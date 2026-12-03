import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { renderCommand } from '../src/commands/render';
import { probe } from '@moylabs/engine';

describe('renderCommand parallel', () => {
  it('renders multiple scenes in parallel with the same output', async () => {
    const project = resolve(import.meta.dirname, '../../../example');
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-p-')), 'demo.mp4');
    await renderCommand({ project, out, scale: 1, parallel: 2 }, { out: () => {}, err: () => {} });
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.frames).toBe(30);
    expect(info.hasAudio).toBe(true);
  }, 120000);
});
