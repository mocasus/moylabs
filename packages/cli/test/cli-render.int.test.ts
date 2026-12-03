import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { probe } from '@moylabs/engine';

const root = resolve(import.meta.dirname, '../../..');
const tsx = join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');

describe('cli render', () => {
  it('renders through the tsx entrypoint without browser helper errors', async () => {
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-cli-')), 'out.mp4');
    execFileSync(process.execPath, [tsx, 'packages/cli/src/bin.ts', 'render', 'example', out, '--scale', '1'], {
      cwd: root,
      stdio: 'pipe',
      timeout: 180000
    });
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.frames).toBe(30);
    expect(info.hasAudio).toBe(true);
  }, 240000);
});
