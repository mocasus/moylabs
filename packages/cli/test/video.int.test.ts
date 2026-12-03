import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { videoCommand } from '../src/commands/video';
import { probe } from '@moylabs/engine';

const io = { out: () => {}, err: () => {} };

describe('videoCommand', () => {
  it('renders a page to an mp4', async () => {
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-v-')), 'out.mp4');
    const page = resolve(import.meta.dirname, '../../../test/fixtures/hello.html');
    await videoCommand({ page, out, fps: 30, scale: 1 }, io);
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.width).toBe(320);
    expect(info.height).toBe(180);
    expect(info.frames).toBe(15);
  });
});
