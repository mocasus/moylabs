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
  dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-freeform-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(
    join(dir, 'project.json'),
    JSON.stringify({ fps: 30, scenes: ['scenes/intro.model.json', 'scenes/raw.html'] })
  );
  writeFileSync(join(dir, 'scenes', 'intro.model.json'), JSON.stringify(MODEL));
  writeFileSync(join(dir, 'scenes', 'raw.html'), '<canvas id="c" width="320" height="180"></canvas>');
  viewer = await startViewer({ projectDir: dir, port: 0 });
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => {
  await page?.close();
  await browser?.close();
  await viewer?.close();
});

describe('studio freeform and reload', () => {
  it('shows a freeform scene read-only', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/raw.html`);
    await page.getByTestId('readonly').waitFor({ state: 'visible' });
    expect(await page.getByTestId('save').isDisabled()).toBe(true);
    const frame = page.locator('[data-testid="readonly-stage"] iframe');
    await frame.waitFor({ state: 'visible' });
    expect(await frame.getAttribute('src')).toContain('raw.html');
    expect(readFileSync(join(dir, 'scenes', 'raw.html'), 'utf8')).toContain('canvas');
  });

  it('does not clobber a dirty model on reload and can discard it', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.getByTestId('layer-box').click();
    await page.getByTestId('prop-x').fill('77');
    writeFileSync(
      join(dir, 'scenes', 'intro.model.json'),
      JSON.stringify({ ...MODEL, layers: [{ ...MODEL.layers[0], x: 5 }] })
    );
    await page.waitForFunction(
      () => document.querySelector('[data-testid="status"]')?.textContent?.includes('File changed'),
      undefined,
      { timeout: 8000 }
    );
    const x = await page.evaluate(() => window.__moylabsStudio!.getState().model!.layers[0].x);
    expect(x).toBe(77);

    await page.getByTestId('reload').click();
    await page.waitForFunction(
      () => window.__moylabsStudio!.getState().model!.layers[0].x === 5,
      undefined,
      { timeout: 8000 }
    );
    expect(await page.getByTestId('prop-x').inputValue()).toBe('5');
  });
});
