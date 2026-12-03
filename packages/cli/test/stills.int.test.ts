import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { stillsCommand } from '../src/commands/stills';

const io = { out: () => {}, err: () => {} };

describe('stillsCommand', () => {
  it('writes one png per time', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'moylabs-s-'));
    const page = resolve(import.meta.dirname, '../../../test/fixtures/hello.html');
    const files = await stillsCommand({ page, outDir, times: [0.1, 0.4], format: 'png', scale: 1 }, io);
    expect(files.length).toBe(2);
    for (const f of files) {
      expect(existsSync(f)).toBe(true);
      expect(readFileSync(f).subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    }
  });
});
