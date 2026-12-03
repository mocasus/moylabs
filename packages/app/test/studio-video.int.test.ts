import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '../src/server';

const MODEL = {
  version: 1,
  canvas: { width: 20, height: 20 },
  duration: 1,
  background: '#000000',
  layers: [{ id: 'clip', type: 'video', x: 0, y: 0, width: 20, height: 20, src: 'clip.mp4', start: 0 }]
};

let viewer: Viewer;
let browser: Browser;
let page: Page;

function makeClip(dir: string): void {
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=red:s=20x20:d=0.5:r=10',
      '-f',
      'lavfi',
      '-i',
      'color=c=blue:s=20x20:d=0.5:r=10',
      '-filter_complex',
      '[0:v][1:v]concat=n=2:v=1:a=0',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-g',
      '1',
      join(dir, 'clip.mp4')
    ],
    { stdio: 'ignore' }
  );
}

beforeAll(async () => {
  if (!existsSync(join(import.meta.dirname, '../studio-dist/index.html'))) {
    execFileSync('npm', ['run', 'build:studio'], {
      cwd: join(import.meta.dirname, '../../..'),
      shell: true,
      stdio: 'inherit'
    });
  }
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-video-'));
  mkdirSync(join(dir, 'scenes'));
  makeClip(dir);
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

function sample() {
  return page.evaluate(() => {
    const frame = document.querySelector('[data-testid="preview"]') as HTMLIFrameElement;
    const canvas = frame.contentDocument!.getElementById('c') as HTMLCanvasElement;
    const data = canvas.getContext('2d')!.getImageData(10, 10, 1, 1).data;
    return [data[0], data[1], data[2]];
  });
}

describe('studio video', () => {
  test('previews the footage frame at the playhead', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.waitForFunction(() => Boolean(window.__moylabsStudio?.getState().model));

    await page.evaluate(() => window.__moylabsStudio!.getState().setTime(0.2));
    await page.waitForFunction(
      () => {
        const frame = document.querySelector('[data-testid="preview"]') as HTMLIFrameElement;
        const canvas = frame?.contentDocument?.getElementById('c') as HTMLCanvasElement | null;
        if (!canvas) return false;
        const data = canvas.getContext('2d')!.getImageData(10, 10, 1, 1).data;
        return data[0] > 120 && data[2] < 100;
      },
      undefined,
      { timeout: 30000 }
    );
    expect((await sample())[0]).toBeGreaterThan(120);

    await page.evaluate(() => window.__moylabsStudio!.getState().setTime(0.8));
    await page.waitForFunction(
      () => {
        const frame = document.querySelector('[data-testid="preview"]') as HTMLIFrameElement;
        const canvas = frame?.contentDocument?.getElementById('c') as HTMLCanvasElement | null;
        if (!canvas) return false;
        const data = canvas.getContext('2d')!.getImageData(10, 10, 1, 1).data;
        return data[2] > 120 && data[0] < 100;
      },
      undefined,
      { timeout: 30000 }
    );
    expect((await sample())[2]).toBeGreaterThan(120);
  }, 60000);
});
