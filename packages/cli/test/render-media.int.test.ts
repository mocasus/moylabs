import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import { launchChrome, openScene, startStaticServer } from '@moylabs/engine';
import { writeModelPage, type SceneModel } from '@moylabs/sdk';

async function writeSheet(dir: string): Promise<void> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<canvas id="s" width="20" height="10"></canvas>');
  const dataUrl = await page.evaluate(() => {
    const canvas = document.getElementById('s') as HTMLCanvasElement;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#ff0000';
    context.fillRect(0, 0, 10, 10);
    context.fillStyle = '#0000ff';
    context.fillRect(10, 0, 10, 10);
    return canvas.toDataURL('image/png');
  });
  writeFileSync(join(dir, 'sheet.png'), Buffer.from(dataUrl.split(',')[1], 'base64'));
  await browser.close();
}

async function withModel(model: SceneModel, sheet: boolean) {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-media-'));
  if (sheet) await writeSheet(dir);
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
          (window as unknown as { renderAt(t: number): void }).renderAt(time);
          const canvas = document.getElementById('c') as HTMLCanvasElement;
          const data = canvas.getContext('2d')!.getImageData(px, py, 1, 1).data;
          return [data[0], data[1], data[2]];
        },
        [t, x, y] as [number, number, number]
      ),
    dataUrl: (t: number) =>
      scene.page.evaluate((time) => {
        (window as unknown as { renderAt(t: number): void }).renderAt(time);
        return (document.getElementById('c') as HTMLCanvasElement).toDataURL('image/png');
      }, t),
    close: async () => {
      await session.close();
      await server.close();
    }
  };
}

const SPRITE: SceneModel = {
  version: 1,
  canvas: { width: 20, height: 10 },
  duration: 1,
  background: '#000000',
  layers: [
    {
      id: 'walk',
      type: 'sprite',
      x: 0,
      y: 0,
      width: 20,
      height: 10,
      src: 'sheet.png',
      frameWidth: 10,
      frameHeight: 10,
      frames: 2,
      frameRate: 2,
      columns: 2
    }
  ]
};

describe('media runtime', () => {
  it('draws the sprite frame for the current time', async () => {
    const scene = await withModel(SPRITE, true);
    try {
      expect(await scene.pixel(0, 5, 5)).toEqual([255, 0, 0]);
      expect(await scene.pixel(0.6, 5, 5)).toEqual([0, 0, 255]);
    } finally {
      await scene.close();
    }
  });

  it('makes grain deterministic and lets light brighten the frame', async () => {
    const grain = await withModel(
      { version: 1, canvas: { width: 20, height: 10 }, duration: 1, background: '#808080', comp: { grain: 0.6 }, layers: [] },
      false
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

    const lit = await withModel(
      {
        version: 1,
        canvas: { width: 20, height: 10 },
        duration: 1,
        background: '#000000',
        comp: { light: { x: 10, y: 5, radius: 20, color: '#ffffff', strength: 1 } },
        layers: []
      },
      false
    );
    try {
      const center = await lit.pixel(0, 10, 5);
      expect(center[0]).toBeGreaterThan(150);
    } finally {
      await lit.close();
    }
  });
});
