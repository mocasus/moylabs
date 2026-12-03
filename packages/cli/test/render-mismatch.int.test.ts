import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { renderCommand } from '../src/commands/render';

describe('renderCommand geometry', () => {
  it('refuses scenes with different dimensions before concatenating', async () => {
    const project = resolve(import.meta.dirname, '../../../test/fixtures/mismatch');
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-m-')), 'out.mp4');
    await expect(renderCommand({ project, out, scale: 1 }, { out: () => {}, err: () => {} })).rejects.toThrow(
      /same width and height/i
    );
  });
});
