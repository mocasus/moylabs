import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { relative } from 'node:path';
import { renderCommand } from '../src/commands/render';
import { launchChrome, openScene, probe, renderFrame, startStaticServer } from '@moylabs/engine';
import { writeModelPage } from '@moylabs/sdk';

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-model-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/intro.model.json'] }));
  writeFileSync(
    join(dir, 'scenes', 'intro.model.json'),
    JSON.stringify({
      version: 1,
      canvas: { width: 320, height: 180 },
      duration: 0.5,
      background: '#F4F2ED',
      layers: [{ id: 'r', type: 'rect', x: 0, y: 0, width: 320, height: 90, fill: '#2C6FE0' }]
    })
  );
  return dir;
}

describe('model scenes', () => {
  it('renders a model scene to an mp4', async () => {
    const dir = project();
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-model-out-')), 'out.mp4');
    await renderCommand({ project: dir, out, scale: 1, parallel: 1 }, { out: () => {}, err: () => {} });
    const info = await probe(out);
    expect(info.width).toBe(320);
    expect(info.height).toBe(180);
    expect(info.frames).toBe(15);
  }, 120000);

  it('draws the model layers', async () => {
    const dir = project();
    const pagePath = writeModelPage(dir, join(dir, 'scenes', 'intro.model.json'), 0);
    const server = await startStaticServer(dir, { port: 0 });
    const session = await launchChrome();
    try {
      const rel = relative(dir, pagePath).split(/[\\/]/).map(encodeURIComponent).join('/');
      const scene = await openScene(session, `${server.url}/${rel}`);
      await renderFrame(scene.page, 0.1, 3);
      const pixel = await scene.page.evaluate(() => {
        const canvas = document.getElementById('c') as HTMLCanvasElement;
        return Array.from(canvas.getContext('2d')!.getImageData(10, 10, 1, 1).data);
      });
      expect(pixel.slice(0, 3)).toEqual([44, 111, 224]);
    } finally {
      await session.close();
      await server.close();
    }
  }, 60000);
});
