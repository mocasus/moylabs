import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { launchChrome, openScene, startStaticServer } from '@moylabs/engine';
import { writeModelPage, type SceneModel } from '@moylabs/sdk';

async function withModel(model: SceneModel) {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-camera-'));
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
    close: async () => {
      await session.close();
      await server.close();
    }
  };
}

const BASE: SceneModel = {
  version: 1,
  canvas: { width: 200, height: 100 },
  duration: 1,
  background: '#000000',
  layers: [{ id: 'box', type: 'rect', x: 0, y: 0, width: 20, height: 20, fill: '#ff0000' }]
};

describe('camera runtime', () => {
  it('renders through the camera transform', async () => {
    const scene = await withModel({ ...BASE, camera: { x: 10, y: 10, zoom: 2 } });
    try {
      expect(await scene.pixel(0, 100, 50)).toEqual([255, 0, 0]);
      expect(await scene.pixel(0, 10, 10)).toEqual([0, 0, 0]);
    } finally {
      await scene.close();
    }
  });

  it('applies camera rotation', async () => {
    const scene = await withModel({
      ...BASE,
      camera: { x: 100, y: 50, zoom: 1, rotation: 90 },
      layers: [{ id: 'box', type: 'rect', x: 110, y: 50, width: 20, height: 10, fill: '#ff0000' }]
    });
    try {
      expect(await scene.pixel(0, 105, 30)).toEqual([255, 0, 0]);
      expect(await scene.pixel(0, 120, 55)).toEqual([0, 0, 0]);
    } finally {
      await scene.close();
    }
  });

  it('moves the frame with keyframed camera values', async () => {
    const scene = await withModel({
      ...BASE,
      duration: 1,
      camera: { x: 100, y: 50, keyframes: { x: [{ t: 0, value: 100 }, { t: 1, value: 80 }] } },
      layers: [{ id: 'box', type: 'rect', x: 100, y: 45, width: 20, height: 10, fill: '#ff0000' }]
    });
    try {
      expect(await scene.pixel(0, 110, 50)).toEqual([255, 0, 0]);
      expect(await scene.pixel(1, 130, 50)).toEqual([255, 0, 0]);
      expect(await scene.pixel(1, 110, 50)).toEqual([0, 0, 0]);
    } finally {
      await scene.close();
    }
  });

  it('is identity without a camera', async () => {
    const scene = await withModel(BASE);
    try {
      expect(await scene.pixel(0, 10, 10)).toEqual([255, 0, 0]);
    } finally {
      await scene.close();
    }
  });
});
