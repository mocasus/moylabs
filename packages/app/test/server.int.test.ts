import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { startViewer, type Viewer } from '../src/server';

let viewer: Viewer | undefined;
afterEach(async () => {
  await viewer?.close();
  viewer = undefined;
});

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-viewer-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/a.html'] }));
  writeFileSync(join(dir, 'scenes', 'a.html'), '<canvas id="c"></canvas>');
  return dir;
}

describe('viewer server', () => {
  it('serves health, project.json, and the scene', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    expect(await (await fetch(`${viewer.url}/api/health`)).json()).toEqual({ ok: true });
    expect((await (await fetch(`${viewer.url}/project.json`)).json()).fps).toBe(30);
    expect(await (await fetch(`${viewer.url}/scenes/a.html`)).text()).toContain('canvas');
  });

  it('writes and reads the selection per scene', async () => {
    const dir = project();
    writeFileSync(join(dir, 'scenes', 'b.html'), '<canvas id="c"></canvas>');
    viewer = await startViewer({ projectDir: dir, port: 0 });
    for (const scene of ['scenes/a.html', 'scenes/b.html']) {
      const response = await fetch(`${viewer.url}/api/selection`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ project: 'project.json', scene, frame: 4, time: 0.13, marks: [] })
      });
      expect(response.status).toBe(200);
    }
    expect(await (await fetch(`${viewer.url}/api/selection?scene=scenes/a.html`)).json()).toMatchObject({
      scene: 'scenes/a.html',
      frame: 4
    });
    expect(await (await fetch(`${viewer.url}/api/selection?scene=scenes/b.html`)).json()).toMatchObject({
      scene: 'scenes/b.html',
      frame: 4
    });
  });

  it('reads a v1 selection file', async () => {
    const dir = project();
    writeFileSync(
      join(dir, 'selection.json'),
      JSON.stringify({ project: 'project.json', scene: 'scenes/a.html', frame: 2, time: 0.1, marks: [] })
    );
    viewer = await startViewer({ projectDir: dir, port: 0 });
    expect(await (await fetch(`${viewer.url}/api/selection?scene=scenes/a.html`)).json()).toMatchObject({
      scene: 'scenes/a.html',
      frame: 2
    });
  });

  it('serves a model scene as a renderable page', async () => {
    const dir = project();
    writeFileSync(
      join(dir, 'scenes', 'hero.model.json'),
      JSON.stringify({
        version: 1,
        canvas: { width: 320, height: 180 },
        duration: 1,
        layers: [{ id: 'title', type: 'text', x: 20, y: 90, text: 'model tilt', font: '20px sans-serif' }]
      })
    );
    viewer = await startViewer({ projectDir: dir, port: 0 });
    const response = await fetch(`${viewer.url}/__model?scene=scenes/hero.model.json`);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<canvas id="c"');
    expect(html).toContain('model tilt');
    expect((await fetch(`${viewer.url}/__model?scene=scenes/a.html`)).status).toBe(400);
  });

  it('serves the optional working status', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    expect(await (await fetch(`${viewer.url}/api/working`)).json()).toEqual({});

    mkdirSync(join(dir, '.moylabs'), { recursive: true });
    writeFileSync(join(dir, '.moylabs', 'working.json'), JSON.stringify({ text: 'redrawing the intro', at: 1 }));
    expect(await (await fetch(`${viewer.url}/api/working`)).json()).toMatchObject({ text: 'redrawing the intro' });
  });

  it('blocks path traversal', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    expect((await fetch(`${viewer.url}/..%2f..%2fpackage.json`)).status).toBe(404);
  });

  it('calls the injected render callback', async () => {
    const dir = project();
    let called = 0;
    viewer = await startViewer({
      projectDir: dir,
      port: 0,
      render: async () => {
        called++;
        return 'out.mp4';
      }
    });
    const response = await fetch(`${viewer.url}/api/render`, { method: 'POST' });
    expect(await response.json()).toEqual({ ok: true, out: 'out.mp4' });
    expect(called).toBe(1);
  });
});
