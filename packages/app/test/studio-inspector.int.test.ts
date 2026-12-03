import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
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
let dir: string;

beforeAll(async () => {
  if (!existsSync(join(import.meta.dirname, '../studio-dist/index.html'))) {
    execFileSync('npm', ['run', 'build:studio'], {
      cwd: join(import.meta.dirname, '../../..'),
      shell: true,
      stdio: 'inherit'
    });
  }
  dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-inspector-'));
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

describe('studio inspector', () => {
  it('edits a layer, saves it, undoes, and redoes', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.getByTestId('layer-box').click();
    await page.getByTestId('prop-x').fill('100');
    await page.getByTestId('dirty').waitFor({ state: 'visible' });

    await page.getByTestId('save').click();
    await page.waitForFunction(() => !document.querySelector('[data-testid="dirty"]'), undefined, { timeout: 5000 });
    const saved = JSON.parse(readFileSync(join(dir, 'scenes', 'intro.model.json'), 'utf8'));
    expect(saved.layers[0].x).toBe(100);

    await page.getByTestId('undo').click();
    await page.waitForFunction(
      () => (document.querySelector('[data-testid="prop-x"]') as HTMLInputElement | null)?.value === '10',
      undefined,
      { timeout: 5000 }
    );
    await page.getByTestId('redo').click();
    await page.waitForFunction(
      () => (document.querySelector('[data-testid="prop-x"]') as HTMLInputElement | null)?.value === '100',
      undefined,
      { timeout: 5000 }
    );
    expect(await page.getByTestId('prop-x').inputValue()).toBe('100');

    await page.getByTestId('prop-x').focus();
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(150);
    expect(await page.getByTestId('prop-x').inputValue()).toBe('100');
  });

  it('adds and deletes layers', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.getByTestId('layer-box').waitFor({ state: 'visible' });
    const before = await page.evaluate(() => window.__moylabsStudio!.getState().model!.layers.length);
    await page.getByTestId('add-rect').click();
    await page.waitForFunction(
      (count) => window.__moylabsStudio!.getState().model!.layers.length === count + 1,
      before,
      { timeout: 5000 }
    );
    await page.getByTestId('delete-layer').click();
    await page.waitForFunction(
      (count) => window.__moylabsStudio!.getState().model!.layers.length === count,
      before,
      { timeout: 5000 }
    );

    await page.getByTestId('add-sprite').click();
    await page.waitForFunction(
      (count) => {
        const layers = window.__moylabsStudio!.getState().model!.layers;
        return layers.length === count + 1 && layers[layers.length - 1].type === 'sprite';
      },
      before,
      { timeout: 5000 }
    );
    await page.getByTestId('prop-frames').fill('0');
    await page.waitForFunction(
      (count) => {
        const layers = window.__moylabsStudio!.getState().model!.layers;
        return layers.length === count + 1 && layers[layers.length - 1].frames === 1;
      },
      before,
      { timeout: 5000 }
    );

    await page.getByTestId('delete-layer').click();
    await page.waitForFunction(
      (count) => window.__moylabsStudio!.getState().model!.layers.length === count,
      before,
      { timeout: 5000 }
    );

    await page.getByTestId('add-video').click();
    await page.waitForFunction(
      (count) => {
        const layers = window.__moylabsStudio!.getState().model!.layers;
        return layers.length === count + 1 && layers[layers.length - 1].type === 'video';
      },
      before,
      { timeout: 5000 }
    );
    await page.getByTestId('delete-layer').click();
    await page.waitForFunction(
      (count) => window.__moylabsStudio!.getState().model!.layers.length === count,
      before,
      { timeout: 5000 }
    );
  });
});
