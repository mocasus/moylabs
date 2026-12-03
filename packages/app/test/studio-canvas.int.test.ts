import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '../src/server';

const MODEL = {
  version: 1,
  canvas: { width: 320, height: 180 },
  duration: 2,
  background: '#F4F2ED',
  layers: [{ id: 'box', type: 'rect', x: 10, y: 20, width: 40, height: 40, fill: '#2C6FE0' }]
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
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-canvas-'));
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

describe('studio canvas', () => {
  it('moves, resizes, and rotates a layer with one undo step each', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.getByTestId('layer-box').click();
    const overlay = await page.getByTestId('canvas-overlay').boundingBox();
    expect(overlay).not.toBeNull();
    const sx = overlay!.width / 320;
    const sy = overlay!.height / 180;

    await page.mouse.move(overlay!.x + 30 * sx, overlay!.y + 40 * sy);
    await page.mouse.down();
    await page.mouse.move(overlay!.x + 80 * sx, overlay!.y + 90 * sy, { steps: 5 });
    await page.mouse.up();

    let state = await page.evaluate(() => window.__moylabsStudio!.getState());
    expect(state.model!.layers[0].x).toBe(60);
    expect(state.model!.layers[0].y).toBe(70);
    expect(state.past).toHaveLength(1);

    await page.getByTestId('undo').click();
    state = await page.evaluate(() => window.__moylabsStudio!.getState());
    expect(state.model!.layers[0].x).toBe(10);

    const handle = await page.locator('[data-handle="se"]').boundingBox();
    expect(handle).not.toBeNull();
    await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      handle!.x + handle!.width / 2 + 20 * sx,
      handle!.y + handle!.height / 2 + 10 * sy,
      { steps: 5 }
    );
    await page.mouse.up();
    state = await page.evaluate(() => window.__moylabsStudio!.getState());
    expect(state.model!.layers[0].width).toBe(60);
    expect(state.model!.layers[0].height).toBe(50);

    const rotate = await page.locator('[data-handle="rotate"]').boundingBox();
    expect(rotate).not.toBeNull();
    await page.mouse.move(rotate!.x + rotate!.width / 2, rotate!.y + rotate!.height / 2);
    await page.mouse.down();
    await page.mouse.move(overlay!.x + overlay!.width - 10 * sx, overlay!.y + overlay!.height / 2, { steps: 5 });
    await page.mouse.up();
    state = await page.evaluate(() => window.__moylabsStudio!.getState());
    expect(state.model!.layers[0].rotation).not.toBe(0);
  });
});
