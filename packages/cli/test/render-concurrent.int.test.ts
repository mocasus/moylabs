import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { renderCommand } from '../src/commands/render';
import { probe } from '@moylabs/engine';

describe('renderCommand concurrency', () => {
  it('two renders of the same project do not clobber each other', async () => {
    const project = resolve(import.meta.dirname, '../../../example');
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-c-'));
    const a = join(dir, 'a.mp4');
    const b = join(dir, 'b.mp4');
    await Promise.all([
      renderCommand({ project, out: a, scale: 1, parallel: 1 }, { out: () => {}, err: () => {} }),
      renderCommand({ project, out: b, scale: 1, parallel: 1 }, { out: () => {}, err: () => {} })
    ]);
    expect((await probe(a)).frames).toBe(30);
    expect((await probe(b)).frames).toBe(30);
  }, 120000);
});
