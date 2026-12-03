import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { launchChrome, openScene, startStaticServer } from '@moylabs/engine';
import { writeModelPage, type SceneModel } from '@moylabs/sdk';

function makeClip(dir: string, colors: string[]): void {
  const inputs = colors.flatMap((color) => ['-f', 'lavfi', '-i', `color=c=${color}:s=20x20:d=0.5:r=10`]);
  const filter = colors.map((_, index) => `[${index}:v]`).join('') + `concat=n=${colors.length}:v=1:a=0`;
  execFileSync(
    'ffmpeg',
    ['-y', ...inputs, '-filter_complex', filter, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-g', '1', join(dir, 'clip.mp4')],
    { stdio: 'ignore' }
  );
}

async function withModel(model: SceneModel, colors?: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-video-'));
  if (colors) makeClip(dir, colors);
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

const MODEL: SceneModel = {
  version: 1,
  canvas: { width: 20, height: 20 },
  duration: 1,
  background: '#000000',
  layers: [{ id: 'clip', type: 'video', x: 0, y: 0, width: 20, height: 20, src: 'clip.mp4', start: 0 }]
};

describe('video runtime', () => {
  it('draws the footage frame for the current time', async () => {
    const scene = await withModel(MODEL, ['red', 'blue']);
    try {
      const early = await scene.pixel(0.2, 10, 10);
      expect(early[0]).toBeGreaterThan(120);
      expect(early[2]).toBeLessThan(100);

      const late = await scene.pixel(0.8, 10, 10);
      expect(late[2]).toBeGreaterThan(120);
      expect(late[0]).toBeLessThan(100);
    } finally {
      await scene.close();
    }
  }, 60000);

  it('offsets footage by the layer start', async () => {
    const model: SceneModel = {
      ...MODEL,
      duration: 0.6,
      layers: [{ ...MODEL.layers[0], start: 0.5 }]
    };
    const scene = await withModel(model, ['#ff0000', '#00ff00', '#0000ff']);
    try {
      const early = await scene.pixel(0.2, 10, 10); // source 0.7s -> green
      expect(early[1]).toBeGreaterThan(120);
      expect(early[0]).toBeLessThan(100);
      expect(early[2]).toBeLessThan(100);

      const late = await scene.pixel(0.8, 10, 10); // source 1.3s -> blue
      expect(late[2]).toBeGreaterThan(120);
      expect(late[0]).toBeLessThan(100);
    } finally {
      await scene.close();
    }
  }, 60000);

  it('renders nothing for missing footage without hanging ready', async () => {
    const scene = await withModel({ ...MODEL, layers: [{ ...MODEL.layers[0], src: 'missing.mp4' }] });
    try {
      expect(await scene.pixel(0.2, 10, 10)).toEqual([0, 0, 0]);
    } finally {
      await scene.close();
    }
  }, 60000);
});
