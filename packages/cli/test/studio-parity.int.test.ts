import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '@moylabs/app';
import { writeModelPage, type SceneModel } from '@moylabs/sdk';
import { stillsCommand } from '../src/commands/stills';
import { ssim } from './helpers/ssim';

const MODEL: SceneModel = {
  version: 1,
  canvas: { width: 320, height: 180 },
  duration: 2,
  background: '#F4F2ED',
  layers: [
    {
      id: 'box',
      type: 'rect',
      x: 10,
      y: 20,
      width: 80,
      height: 60,
      fill: '#2C6FE0',
      keyframes: {
        x: [
          { t: 0, value: 10 },
          { t: 1, value: 120 },
          { t: 2, value: 10 }
        ]
      }
    },
    { id: 'title', type: 'text', x: 40, y: 140, text: 'Studio parity', font: '700 24px sans-serif', color: '#1D1D1F' }
  ]
};

let viewer: Viewer;
let browser: Browser;
let page: Page;
let dir: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'moylabs-parity-'));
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

describe('studio parity', () => {
  it('matches the engine still within SSIM 0.98', async () => {
    const outDir = join(dir, 'stills');
    const pagePath = writeModelPage(dir, join(dir, 'scenes', 'intro.model.json'), 0);
    const [png] = await stillsCommand({ page: pagePath, outDir, times: [1], scale: 1 }, { out: () => {}, err: () => {} });
    expect(png).toBeTruthy();
    const rendered = readFileSync(png!);

    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.waitForFunction(() => Boolean(window.__moylabsStudio?.getState().model));
    const preview = await page.evaluate(async () => {
      window.__moylabsStudio!.getState().setTime(1);
      await new Promise((resolve) => setTimeout(resolve, 150));
      const frame = document.querySelector('[data-testid="preview"]') as HTMLIFrameElement;
      return (frame.contentDocument!.getElementById('c') as HTMLCanvasElement).toDataURL('image/png');
    });
    const score = await ssim(page, rendered, Buffer.from(preview.split(',')[1], 'base64'));
    expect(score).toBeGreaterThanOrEqual(0.98);
  });
});
