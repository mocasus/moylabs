import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cpSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '../src/server';

let viewer: Viewer;
let browser: Browser;
let page: Page;

beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-ui-'));
  cpSync(resolve(import.meta.dirname, '../../../example'), dir, {
    recursive: true,
    filter: (src) => {
      const parts = src.split(/[\\/]/);
      return (
        !parts.includes('.moylabs') &&
        !parts.includes('out') &&
        !parts.includes('selection') &&
        !src.endsWith('selection.json')
      );
    }
  });
  viewer = await startViewer({ projectDir: dir, port: 0 });
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => {
  await page?.close();
  await browser?.close();
  await viewer?.close();
});

describe('viewer ui', () => {
  it('loads a scene and saves a mark through the UI', async () => {
    await page.goto(viewer.url);
    await page.waitForFunction(() => document.querySelectorAll('#scenes button').length > 0);
    await page.waitForFunction(() => document.getElementById('scene-title')?.textContent?.includes('01-title'));
    await page.waitForTimeout(500);

    page.on('dialog', (dialog) => dialog.accept('make it pop'));
    const box = await page.locator('#marks').boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.waitForTimeout(800);

    const response = await page.request.get(`${viewer.url}/api/selection`);
    const selection = (await response.json()) as { marks: { note: string }[] };
    expect(selection.marks.length).toBe(1);
    expect(selection.marks[0].note).toBe('make it pop');
  }, 60000);
});
