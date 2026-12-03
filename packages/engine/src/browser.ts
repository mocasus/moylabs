import { existsSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { MissingBinaryError, OddCanvasError, SceneLoadTimeoutError } from './errors';
import { ENCODER_SCRIPT, RUNTIME_SCRIPT } from './runtime';

export interface SceneEvent {
  name: string;
  t: number;
}

export interface SceneHandle {
  page: Page;
  total: number;
  events: SceneEvent[];
  width: number;
  height: number;
}

export interface BrowserSession {
  page: Page;
  close(): Promise<void>;
}

export async function launchChrome(opts: { chromePath?: string } = {}): Promise<BrowserSession> {
  try {
    let executablePath = opts.chromePath;
    if (!executablePath) {
      try {
        if (!existsSync(chromium.executablePath())) executablePath = findChromePath();
      } catch {
        executablePath = findChromePath();
      }
    }
    const browser: Browser = await chromium.launch({
      executablePath,
      args: ['--enable-gpu', '--enable-unsafe-swiftshader']
    });
    const page = await browser.newPage();
    return { page, close: () => browser.close() };
  } catch (error) {
    const message = String((error as Error).message ?? error);
    if (/Executable doesn't exist|ENOENT|not found/i.test(message)) {
      throw new MissingBinaryError('chrome', 'Install Chrome/Chromium or run `npx playwright install chromium`.');
    }
    throw error;
  }
}

export function findChromePath(): string | undefined {
  const candidates: string[] = [];
  if (process.env.CHROME) candidates.push(process.env.CHROME);
  try {
    const bundled = chromium.executablePath();
    if (bundled) candidates.push(bundled);
  } catch {
    // Playwright may not have a downloaded browser yet; system Chrome is enough.
  }
  const system = [
    process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined,
    process.platform === 'win32' ? 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe' : undefined,
    process.platform === 'win32' && process.env.LOCALAPPDATA
      ? `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`
      : undefined,
    process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter((candidate): candidate is string => Boolean(candidate));
  candidates.push(...system);
  return candidates.find((candidate) => existsSync(candidate));
}

export async function openScene(
  session: BrowserSession,
  url: string,
  opts: { timeoutMs?: number; scale?: number } = {}
): Promise<SceneHandle> {
  const timeoutMs = opts.timeoutMs ?? 30000;
  const page = session.page;
  page.setDefaultTimeout(timeoutMs);
  await page.addInitScript(RUNTIME_SCRIPT);
  await page.addInitScript(ENCODER_SCRIPT);
  const full = opts.scale ? `${url}${url.includes('?') ? '&' : '?'}scale=${opts.scale}` : url;
  try {
    await page.goto(full, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => 'TOTAL' in window && 'renderAt' in window, undefined, { timeout: timeoutMs });
    await page.evaluate(async (ms) => {
      const ready = (window as any).ready;
      if (!ready) return;
      await Promise.race([
        Promise.resolve(ready),
        new Promise((_, reject) => setTimeout(() => reject(new Error('scene ready timeout')), ms))
      ]);
    }, timeoutMs);
  } catch {
    throw new SceneLoadTimeoutError(full);
  }
  const info = await page.evaluate(() => {
    const canvas = document.getElementById('c') as HTMLCanvasElement | null;
    return {
      total: Number((window as any).TOTAL),
      events: ((window as any).EVENTS ?? []) as { name: string; t: number }[],
      width: canvas?.width ?? 0,
      height: canvas?.height ?? 0
    };
  });
  if (!info.width || !info.height) throw new OddCanvasError(info.width, info.height);
  if (info.width % 2 !== 0 || info.height % 2 !== 0) throw new OddCanvasError(info.width, info.height);
  return { page, total: info.total, events: info.events, width: info.width, height: info.height };
}
