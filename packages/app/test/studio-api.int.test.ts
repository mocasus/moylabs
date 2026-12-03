import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { startViewer, type Viewer } from '../src/server';

let viewer: Viewer | undefined;
afterEach(async () => {
  await viewer?.close();
  viewer = undefined;
});

const MODEL = {
  version: 1,
  canvas: { width: 320, height: 180 },
  duration: 2,
  background: '#F4F2ED',
  layers: [{ id: 'box', type: 'rect', x: 10, y: 20, width: 40, height: 40, fill: '#2C6FE0' }]
};

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-api-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(
    join(dir, 'project.json'),
    JSON.stringify({ fps: 30, scenes: ['scenes/intro.model.json', 'scenes/raw.html'] })
  );
  writeFileSync(join(dir, 'scenes', 'intro.model.json'), JSON.stringify(MODEL));
  writeFileSync(join(dir, 'scenes', 'raw.html'), '<canvas id="c"></canvas>');
  return dir;
}

describe('studio api', () => {
  it('lists scenes with their kind', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    const body = (await (await fetch(`${viewer.url}/api/project`)).json()) as {
      fps: number;
      scenes: { path: string; kind: string }[];
    };
    expect(body.fps).toBe(30);
    expect(body.scenes).toEqual([
      { path: 'scenes/intro.model.json', kind: 'model' },
      { path: 'scenes/raw.html', kind: 'freeform' }
    ]);
  });

  it('reads and atomically writes a model', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    const got = (await (await fetch(`${viewer.url}/api/model?scene=scenes/intro.model.json`)).json()) as {
      model: { layers: { id: string }[] };
    };
    expect(got.model.layers[0].id).toBe('box');

    const next = { ...MODEL, layers: [{ ...MODEL.layers[0], x: 99 }] };
    const put = await fetch(`${viewer.url}/api/model?scene=scenes/intro.model.json`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: next })
    });
    expect(put.status).toBe(200);
    expect(JSON.parse(readFileSync(join(dir, 'scenes', 'intro.model.json'), 'utf8')).layers[0].x).toBe(99);
  });

  it('rejects an invalid model without touching the file', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    const before = readFileSync(join(dir, 'scenes', 'intro.model.json'), 'utf8');
    const put = await fetch(`${viewer.url}/api/model?scene=scenes/intro.model.json`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: { version: 1 } })
    });
    expect(put.status).toBe(400);
    expect(readFileSync(join(dir, 'scenes', 'intro.model.json'), 'utf8')).toBe(before);
  });

  it('rejects freeform and traversal scene paths', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    expect((await fetch(`${viewer.url}/api/model?scene=scenes/raw.html`)).status).toBe(400);
    expect((await fetch(`${viewer.url}/api/model?scene=../package.json`)).status).toBe(404);
  });
});
