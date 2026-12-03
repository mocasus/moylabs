import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { launchChrome, openScene, startStaticServer } from '@moylabs/engine';
import { writeModelPage, type SceneModel } from '@moylabs/sdk';

async function withModel(model: SceneModel) {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-fade-'));
  const modelPath = join(dir, 'scene.model.json');
  writeFileSync(modelPath, JSON.stringify(model));
  writeModelPage(dir, modelPath, 0);
  const server = await startStaticServer(dir, { port: 0 });
  const session = await launchChrome();
  const scene = await openScene(session, `${server.url}/.moylabs/generated/scene-0.html`);
  return {
    pixel: (t: number) =>
      scene.page.evaluate((time) => {
        return (async () => {
          await (window as unknown as { renderAt(t: number): Promise<void> }).renderAt(time);
          const canvas = document.getElementById('c') as HTMLCanvasElement;
          const data = canvas.getContext('2d')!.getImageData(10, 10, 1, 1).data;
          return [data[0], data[1], data[2], data[3]];
        })();
      }, t),
    close: async () => {
      await session.close();
      await server.close();
    }
  };
}

const BASE: SceneModel = {
  version: 1,
  canvas: { width: 20, height: 20 },
  duration: 3,
  background: '#ffffff',
  layers: [{ id: 'box', type: 'rect', x: 0, y: 0, width: 20, height: 20, fill: '#000000' }]
};

describe('layer fades', () => {
  it('fades a layer in over its fadeIn duration', async () => {
    const scene = await withModel({ ...BASE, layers: [{ ...BASE.layers[0], fadeIn: 1 }] });
    try {
      expect((await scene.pixel(0))[0]).toBeGreaterThan(240);
      const half = (await scene.pixel(0.5))[0];
      expect(half).toBeGreaterThan(100);
      expect(half).toBeLessThan(160);
      expect((await scene.pixel(1))[0]).toBeLessThan(10);
    } finally {
      await scene.close();
    }
  });

  it('fades a layer out before its out time', async () => {
    const scene = await withModel({
      ...BASE,
      layers: [{ ...BASE.layers[0], timing: { out: 2 }, fadeOut: 1 }]
    });
    try {
      const half = (await scene.pixel(1.5))[0];
      expect(half).toBeGreaterThan(100);
      expect(half).toBeLessThan(160);
      expect((await scene.pixel(2))[0]).toBeGreaterThan(240);
    } finally {
      await scene.close();
    }
  });
});
