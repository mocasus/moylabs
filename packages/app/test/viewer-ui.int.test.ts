import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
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
  writeFileSync(
    join(dir, 'scenes', '03-model.model.json'),
    JSON.stringify({
      version: 1,
      canvas: { width: 320, height: 180 },
      duration: 1,
      layers: [{ id: 'title', type: 'text', x: 20, y: 90, text: 'model scene', font: '20px sans-serif' }]
    })
  );
  const projectPath = join(dir, 'project.json');
  const project = JSON.parse(readFileSync(projectPath, 'utf8')) as { scenes: string[] };
  project.scenes.push('scenes/03-model.model.json');
  writeFileSync(projectPath, JSON.stringify(project));
  mkdirSync(join(dir, '.moylabs'), { recursive: true });
  writeFileSync(
    join(dir, '.moylabs', 'timeline.json'),
    JSON.stringify({
      version: 1,
      audio: 'audio/click.wav',
      scenes: [
        { id: '01-title', path: 'scenes/01-title.html', start: 0, end: 0.5, duration: 0.5 },
        { id: '02-outro', path: 'scenes/02-outro.html', start: 1.25, end: 1.75, duration: 0.5 }
      ]
    })
  );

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

async function waitForScene(title: string) {
  await page.waitForFunction(
    (name) =>
      document.getElementById('scene-title')?.textContent?.includes(name) &&
      (document.body as HTMLElement).dataset.sceneLoading === 'false',
    title
  );
}

describe('viewer ui', () => {
  it('loads a scene and saves a mark through the UI', async () => {
    await page.goto(viewer.url);
    await page.waitForFunction(() => document.querySelectorAll('#scenes button').length > 0);
    await waitForScene('01-title');
    await page.waitForTimeout(300);

    const box = await page.locator('#marks').boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.waitForTimeout(800);

    const response = await page.request.get(`${viewer.url}/api/selection?scene=scenes/01-title.html`);
    const selection = (await response.json()) as { marks: { note: string }[] };
    expect(selection.marks.length).toBe(1);
    expect(selection.marks[0].note).toBe('make it pop');
  }, 60000);

  it('records a pencil stroke and a time range', async () => {
    await page.goto(viewer.url);
    await waitForScene('01-title');
    await page.waitForTimeout(300);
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

    const response = await page.request.get(`${viewer.url}/api/selection?scene=scenes/01-title.html`);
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

  it('loads a model scene as a canvas', async () => {
    await page.goto(viewer.url);
    await page.getByRole('button', { name: '03-model.model.json' }).click();
    await waitForScene('03-model');
    await page.waitForFunction(() => document.getElementById('time')?.textContent?.includes('/ 1.00s'));
    const frame = page.frameLocator('#scene');
    expect(await frame.locator('canvas#c').getAttribute('width')).toBe('320');
    expect(await frame.locator('body').innerText()).not.toContain('version');
  }, 60000);

  it('opens the requested scene from the query', async () => {
    await page.goto(`${viewer.url}?scene=1`);
    await waitForScene('02-outro');
    expect(await page.locator('#scene-title').innerText()).toContain('02-outro');
    expect(await page.evaluate(() => document.body.dataset.sceneStart)).toBe('1.25');
  }, 60000);

  it('keeps notes separate when switching scenes', async () => {
    await page.goto(viewer.url);
    await waitForScene('01-title');
    await page.waitForTimeout(300);

    dialogNote = 'scene one keep';
    let box = await page.locator('#marks').boundingBox();
    await page.mouse.click(box!.x + box!.width * 0.2, box!.y + box!.height * 0.2);
    await page.waitForTimeout(700);

    await page.getByRole('button', { name: '02-outro.html' }).click();
    await waitForScene('02-outro');
    dialogNote = 'scene two keep';
    box = await page.locator('#marks').boundingBox();
    await page.mouse.click(box!.x + box!.width * 0.3, box!.y + box!.height * 0.3);
    await page.waitForTimeout(700);

    await page.getByRole('button', { name: '01-title.html' }).click();
    await waitForScene('01-title');
    await page.waitForTimeout(300);

    const list = await page.locator('#note-list').innerText();
    expect(list).toContain('scene one keep');
    expect(list).not.toContain('scene two keep');

    const one = (await (await page.request.get(`${viewer.url}/api/selection?scene=scenes/01-title.html`)).json()) as {
      marks: { note: string }[];
    };
    const two = (await (await page.request.get(`${viewer.url}/api/selection?scene=scenes/02-outro.html`)).json()) as {
      marks: { note: string }[];
    };
    expect(one.marks.some((mark) => mark.note === 'scene one keep')).toBe(true);
    expect(two.marks.some((mark) => mark.note === 'scene two keep')).toBe(true);
    expect(two.marks.some((mark) => mark.note === 'scene one keep')).toBe(false);
  }, 60000);
});
