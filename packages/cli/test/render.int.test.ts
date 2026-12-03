import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { renderCommand } from '../src/commands/render';
import { probe } from '@moylabs/engine';

describe('renderCommand', () => {
  it('renders all scenes with audio into one mp4', async () => {
    const project = resolve(import.meta.dirname, '../../../example');
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-r-')), 'demo.mp4');
    await renderCommand({ project, out, scale: 1 }, { out: () => {}, err: () => {} });
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.width).toBe(320);
    expect(info.height).toBe(180);
    expect(info.frames).toBe(30);
    expect(info.hasAudio).toBe(true);
  });
});
