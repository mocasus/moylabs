import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '../src/server';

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
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/a.html'] }));
  writeFileSync(join(dir, 'scenes', 'a.html'), '<canvas id="c" width="320" height="180"></canvas>');
  viewer = await startViewer({ projectDir: dir, port: 0 });
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => {
  await page?.close();
  await browser?.close();
  await viewer?.close();
});

describe('studio host', () => {
  it('serves the built studio SPA at /studio', async () => {
    const response = await page.goto(`${viewer.url}/studio`);
    expect(response?.status()).toBe(200);
    const shell = page.getByTestId('studio');
    await shell.waitFor({ state: 'visible' });
    expect(await shell.textContent()).toContain('moylabs studio');
  });
});
