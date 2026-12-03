import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import { launchChrome, openScene, startStaticServer } from '@moylabs/engine';
import { writeModelPage, type SceneModel } from '@moylabs/sdk';

const COLORS = ['#ff0000', '#00ff00', '#0000ff', '#ffffff'];

async function writeSheet(dir: string, name: string, width: number, height: number, cells: string[]): Promise<void> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`<canvas id="s" width="${width}" height="${height}"></canvas>`);
  const dataUrl = await page.evaluate(
    ([w, h, fill]) => {
      const canvas = document.getElementById('s') as HTMLCanvasElement;
      const context = canvas.getContext('2d')!;
      const cell = w / 2;
      for (let index = 0; index < fill.length; index++) {
        const col = index % 2;
        const row = Math.floor(index / 2);
        context.fillStyle = fill[index];
        context.fillRect(col * cell, row * cell, cell, cell);
      }
      return canvas.toDataURL('image/png');
    },
    [width, height, cells] as [number, number, string[]]
  );
  writeFileSync(join(dir, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
  await browser.close();
}

async function withModel(model: SceneModel, sheet?: { name: string; width: number; height: number; cells: string[] }) {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-media-'));
  if (sheet) await writeSheet(dir, sheet.name, sheet.width, sheet.height, sheet.cells);
  const modelPath = join(dir, 'scene.model.json');
  writeFileSync(modelPath, JSON.stringify(model));
  writeModelPage(dir, modelPath, 0);
  const server = await startStaticServer(dir, { port: 0 });
  const session = await launchChrome();
  const scene = await openScene(session, `${server.url}/.moylabs/generated/scene-0.html`);
  return {
    pixel: (t: number, x: number, y: number) =>
      scene.page.evaluate(
        ([time, px, py]) => {
          return (async () => {
            await (window as unknown as { renderAt(t: number): Promise<void> }).renderAt(time);
            const canvas = document.getElementById('c') as HTMLCanvasElement;
            const data = canvas.getContext('2d')!.getImageData(px, py, 1, 1).data;
            return [data[0], data[1], data[2]];
          })();
        },
        [t, x, y] as [number, number, number]
      ),
    dataUrl: (t: number) =>
      scene.page.evaluate((time) => {
        return (async () => {
          await (window as unknown as { renderAt(t: number): Promise<void> }).renderAt(time);
          return (document.getElementById('c') as HTMLCanvasElement).toDataURL('image/png');
        })();
      }, t),
    close: async () => {
      await session.close();
      await server.close();
    }
  };
}

const SHEET = { name: 'sheet.png', width: 20, height: 20, cells: COLORS };

const QUAD: SceneModel = {
  version: 1,
  canvas: { width: 20, height: 20 },
  duration: 3,
  background: '#000000',
  layers: [
    {
      id: 'walk',
      type: 'sprite',
      x: 0,
      y: 0,
      width: 20,
      height: 20,
      src: 'sheet.png',
      frameWidth: 10,
      frameHeight: 10,
      frames: 4,
      frameRate: 2,
      columns: 2
    }
  ]
};

describe('media runtime', () => {
  it('draws sprite frames, rows, and wraps modulo frames', async () => {
    const scene = await withModel(QUAD, SHEET);
    try {
      expect(await scene.pixel(0, 5, 5)).toEqual([255, 0, 0]);
      expect(await scene.pixel(0.5, 15, 5)).toEqual([0, 255, 0]);
      expect(await scene.pixel(1, 5, 15)).toEqual([0, 0, 255]);
      expect(await scene.pixel(1.5, 15, 15)).toEqual([255, 255, 255]);
      expect(await scene.pixel(2, 5, 5)).toEqual([255, 0, 0]);
    } finally {
      await scene.close();
    }
  });

  it('clamps before the sprite start offset', async () => {
    const scene = await withModel({ ...QUAD, duration: 3, layers: [{ ...QUAD.layers[0], start: 1 }] }, SHEET);
    try {
      expect(await scene.pixel(0.5, 5, 5)).toEqual([255, 0, 0]);
      expect(await scene.pixel(1.5, 15, 5)).toEqual([0, 255, 0]);
    } finally {
      await scene.close();
    }
  });

  it('does not throw on a missing sheet', async () => {
    const scene = await withModel({ ...QUAD, background: '#123456', layers: [{ ...QUAD.layers[0], src: 'missing.png' }] }, SHEET);
    try {
      expect(await scene.pixel(0, 5, 5)).toEqual([0x12, 0x34, 0x56]);
    } finally {
      await scene.close();
    }
  });

  it('makes grain deterministic and lets light brighten the frame', async () => {
    const grain = await withModel(
      { version: 1, canvas: { width: 20, height: 10 }, duration: 1, background: '#808080', comp: { grain: 0.6 }, layers: [] }
    );
    try {
      const a = await grain.dataUrl(0.3);
      const b = await grain.dataUrl(0.3);
      const c = await grain.dataUrl(0.6);
      expect(a).toBe(b);
      expect(a).not.toBe(c);
    } finally {
      await grain.close();
    }

    const lit = await withModel({
      version: 1,
      canvas: { width: 20, height: 10 },
      duration: 1,
      background: '#000000',
      comp: { light: { x: 10, y: 5, radius: 20, color: '#ffffff', strength: 1 } },
      layers: []
    });
    try {
      expect((await lit.pixel(0, 10, 5))[0]).toBeGreaterThan(150);
    } finally {
      await lit.close();
    }
  });

  it('leaves the frame untouched for zero-strength or out-of-radius light', async () => {
    const off = await withModel({
      version: 1,
      canvas: { width: 20, height: 10 },
      duration: 1,
      background: '#336699',
      comp: { light: { x: 10, y: 5, radius: 10, color: '#ffffff', strength: 0 } },
      layers: []
    });
    try {
      expect(await off.pixel(0, 10, 5)).toEqual([0x33, 0x66, 0x99]);
    } finally {
      await off.close();
    }

    const far = await withModel({
      version: 1,
      canvas: { width: 20, height: 10 },
      duration: 1,
      background: '#336699',
      comp: { light: { x: 0, y: 0, radius: 2, color: '#ffffff', strength: 1 } },
      layers: []
    });
    try {
      expect(await far.pixel(0, 18, 9)).toEqual([0x33, 0x66, 0x99]);
    } finally {
      await far.close();
    }
  });
});
