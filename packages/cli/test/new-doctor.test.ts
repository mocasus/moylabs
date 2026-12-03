import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { newCommand } from '../src/commands/new';
import { doctorCommand } from '../src/commands/doctor';

const io = { out: () => {}, err: () => {} };

describe('newCommand', () => {
  it('copies the example project into a folder', async () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'moylabs-n-')), 'demo');
    await newCommand({ folder: dir }, io);
    expect(existsSync(join(dir, 'project.json'))).toBe(true);
    expect(existsSync(join(dir, 'scenes'))).toBe(true);
  });
});

describe('doctorCommand', () => {
  it('reports missing binaries without throwing', async () => {
    const report = await doctorCommand(io, {
      version: async () => 'v24.0.0',
      findChrome: async () => '',
      which: async (b: string) => (b === 'ffmpeg' ? '8.0' : '')
    });
    expect(report.node.ok).toBe(true);
    expect(report.ffmpeg.ok).toBe(true);
    expect(report.ffprobe.ok).toBe(false);
  });
});
