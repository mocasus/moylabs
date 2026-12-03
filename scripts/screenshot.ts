import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { startViewer } from '../packages/app/src/server';

const dir = mkdtempSync(join(tmpdir(), 'moylabs-shot-'));
cpSync(resolve('example'), dir, {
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

const viewer = await startViewer({ projectDir: dir, port: 0 });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(viewer.url);
await page.waitForFunction(() => document.getElementById('scene-title')?.textContent?.includes('01-title'));
await page.waitForTimeout(800);

page.on('dialog', (dialog) => dialog.accept('Land the title closer to the dot'));
const box = await page.locator('#marks').boundingBox();
if (box) {
  await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.78, box.y + box.height * 0.62, { steps: 8 });
  await page.mouse.up();
}
await page.waitForTimeout(800);

mkdirSync('assets', { recursive: true });
await page.screenshot({ path: 'assets/viewer.png' });
await browser.close();
await viewer.close();
rmSync(dir, { recursive: true, force: true });
console.log('wrote assets/viewer.png');
