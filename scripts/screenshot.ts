import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { startViewer } from '../packages/app/src/server';

const viewer = await startViewer({ projectDir: resolve('example'), port: 0 });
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
console.log('wrote assets/viewer.png');
