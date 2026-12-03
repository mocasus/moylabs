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
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-timeline-'));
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

describe('studio timeline', () => {
  it('moves a clip, adds a keyframe, and drags the keyframe', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.getByTestId('layer-box').click();

    const clip = await page.getByTestId('clip-box').boundingBox();
    const timeline = await page.getByTestId('timeline').boundingBox();
    expect(clip).not.toBeNull();
    expect(timeline).not.toBeNull();
    const perSecond = timeline!.width / 2;

    await page.mouse.move(clip!.x + clip!.width / 2, clip!.y + clip!.height / 2);
    await page.mouse.down();
    await page.mouse.move(clip!.x + clip!.width / 2 + perSecond * 0.5, clip!.y + clip!.height / 2, { steps: 5 });
    await page.mouse.up();

    let state = await page.evaluate(() => window.__moylabsStudio!.getState());
    expect(state.model!.layers[0].timing!.in).toBeCloseTo(0.5, 1);

    await page.getByTestId('add-keyframe').click();
    state = await page.evaluate(() => window.__moylabsStudio!.getState());
    expect(state.model!.layers[0].keyframes?.x?.[0]).toMatchObject({ t: 0, value: 10 });

    const dot = await page.getByTestId('kf-box-x-0').boundingBox();
    expect(dot).not.toBeNull();
    await page.mouse.move(dot!.x + dot!.width / 2, dot!.y + dot!.height / 2);
    await page.mouse.down();
    await page.mouse.move(dot!.x + dot!.width / 2 + perSecond * 0.5, dot!.y + dot!.height / 2, { steps: 5 });
    await page.mouse.up();

    state = await page.evaluate(() => window.__moylabsStudio!.getState());
    expect(state.model!.layers[0].keyframes!.x![0].t).toBeCloseTo(0.5, 1);
  });
});
