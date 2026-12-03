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
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-load-'));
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

describe('studio load', () => {
  it('renders the model through the shared runtime', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.getByTestId('scene-0').waitFor({ state: 'visible' });
    await page.getByTestId('layer-box').waitFor({ state: 'visible' });
    await page.waitForFunction(() => Boolean(window.__moylabsStudio?.getState().model));
    await page.waitForFunction(
      () => {
        const frame = document.querySelector('[data-testid="preview"]') as HTMLIFrameElement | null;
        const canvas = frame?.contentDocument?.getElementById('c') as HTMLCanvasElement | null;
        if (!canvas || canvas.width !== 320) return false;
        const data = canvas.getContext('2d')!.getImageData(15, 25, 1, 1).data;
        return data[0] === 0x2c && data[1] === 0x6f && data[2] === 0xe0;
      },
      undefined,
      { timeout: 10000 }
    );
    const pixel = await page.evaluate(() => {
      const frame = document.querySelector('[data-testid="preview"]') as HTMLIFrameElement;
      const canvas = frame.contentDocument!.getElementById('c') as HTMLCanvasElement;
      const data = canvas.getContext('2d')!.getImageData(15, 25, 1, 1).data;
      return [data[0], data[1], data[2]];
    });
    expect(pixel).toEqual([0x2c, 0x6f, 0xe0]);
  });
});
