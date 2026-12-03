import type { Page } from 'playwright';
import { FrameRenderError } from './errors';

export const RUNTIME_SCRIPT = `
window.__moylabs = {
  async renderFrame(t) {
    try { await window.renderAt(t); return { ok: true }; }
    catch (e) { return { ok: false, error: String((e && e.stack) || e) }; }
  }
};`;

export async function renderFrame(page: Page, t: number, frame = Math.round(t * 30)): Promise<void> {
  const result = (await page.evaluate((time) => (window as any).__moylabs.renderFrame(time), t)) as {
    ok: boolean;
    error?: string;
  };
  if (!result.ok) throw new FrameRenderError(frame, result.error ?? 'unknown error');
}
