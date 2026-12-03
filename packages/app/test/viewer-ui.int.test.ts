import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cpSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '../src/server';

let viewer: Viewer;
let browser: Browser;
let page: Page;
let dialogNote = 'make it pop';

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
  page.on('dialog', (dialog) => dialog.accept(dialogNote));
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

    const box = await page.locator('#marks').boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.waitForTimeout(800);

    const response = await page.request.get(`${viewer.url}/api/selection`);
    const selection = (await response.json()) as { marks: { note: string }[] };
    expect(selection.marks.length).toBe(1);
    expect(selection.marks[0].note).toBe('make it pop');
  }, 60000);

  it('records a pencil stroke and a time range', async () => {
    await page.goto(viewer.url);
    await page.waitForFunction(() => document.getElementById('scene-title')?.textContent?.includes('01-title'));
    await page.waitForTimeout(400);
    dialogNote = 'pencil and range';

    const frame = await page.locator('#marks').boundingBox();
    expect(frame).not.toBeNull();
    await page.getByTitle('Pencil (3)').click();
    await page.mouse.move(frame!.x + frame!.width * 0.3, frame!.y + frame!.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(frame!.x + frame!.width * 0.45, frame!.y + frame!.height * 0.55, { steps: 8 });
    await page.mouse.move(frame!.x + frame!.width * 0.6, frame!.y + frame!.height * 0.45, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(600);

    const track = await page.locator('#range').boundingBox();
    expect(track).not.toBeNull();
    await page.getByTitle('Range (4)').click();
    await page.mouse.move(track!.x + track!.width * 0.15, track!.y + track!.height / 2);
    await page.mouse.down();
    await page.mouse.move(track!.x + track!.width * 0.65, track!.y + track!.height / 2, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(800);

    const response = await page.request.get(`${viewer.url}/api/selection`);
    const selection = (await response.json()) as {
      marks: { type: string; points?: number[][]; time?: number; endTime?: number }[];
    };
    const pencil = selection.marks.find((mark) => mark.type === 'pencil');
    const range = selection.marks.find((mark) => mark.type === 'range');
    expect(pencil?.points?.length).toBeGreaterThan(1);
    expect(range?.endTime ?? 0).toBeGreaterThan(range?.time ?? 0);
    expect(await page.locator('#ink polyline').count()).toBe(1);
    expect(await page.locator('.range-span').count()).toBe(1);
  }, 60000);
});
