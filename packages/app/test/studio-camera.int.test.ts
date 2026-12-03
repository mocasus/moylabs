import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '../src/server';

const MODEL = {
  version: 1,
  canvas: { width: 200, height: 100 },
  duration: 1,
  background: '#F4F2ED',
  camera: { x: 50, y: 50, zoom: 2 },
  layers: [{ id: 'box', type: 'rect', x: 60, y: 50, width: 20, height: 20, fill: '#2C6FE0' }]
};

let viewer: Viewer;
let browser: Browser;
let page: Page;

beforeAll(async () => {
  if (!existsSync(join(import.meta.dirname, '../studio-dist/index.html'))) {
    execFileSync('npm', ['run', 'build:studio'], {
      cwd: join(import.meta.dirname, '../../..'),
      shell: true,
      stdio: 'inherit'
    });
  }
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-camera-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/intro.model.json'] }));
  writeFileSync(join(dir, 'scenes', 'intro.model.json'), JSON.stringify(MODEL));
  viewer = await startViewer({ projectDir: dir, port: 0 });
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => {
  await page?.close();
  await browser?.close();
  await viewer?.close();
});

describe('studio camera', () => {
  it('draws the bbox on the projected layer and drags in model units', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.getByTestId('layer-box').click();
    const overlay = await page.getByTestId('canvas-overlay').boundingBox();
    expect(overlay).not.toBeNull();
    const sx = overlay!.width / 200;
    const sy = overlay!.height / 100;

    const bbox = await page.getByTestId('bbox').boundingBox();
    expect(bbox).not.toBeNull();
    // Camera target (50,50), zoom 2, rect centre (70,60) -> screen (140,70).
    expect(bbox!.x).toBeCloseTo(overlay!.x + 120 * sx, 0);
    expect(bbox!.y).toBeCloseTo(overlay!.y + 50 * sy, 0);

    await page.mouse.move(overlay!.x + 140 * sx, overlay!.y + 70 * sy);
    await page.mouse.down();
    await page.mouse.move(overlay!.x + 160 * sx, overlay!.y + 70 * sy, { steps: 5 });
    await page.mouse.up();

    const state = await page.evaluate(() => window.__moylabsStudio!.getState());
    expect(state.model!.layers[0].x).toBe(70);
    expect(state.model!.layers[0].y).toBe(50);
    expect(state.past).toHaveLength(1);
  });
});
