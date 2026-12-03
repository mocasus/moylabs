import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { workingCommand } from '../src/commands/working';
import { runCli } from '../src/cli';

const io = () => ({ out: () => {}, err: () => {} });

describe('working', () => {
  it('writes and clears a working status', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-working-'));
    writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['a.html'] }));

    await workingCommand({ project: dir, text: 'redrawing the intro' }, io());
    const file = join(dir, '.moylabs', 'working.json');
    expect(JSON.parse(readFileSync(file, 'utf8')).text).toBe('redrawing the intro');

    await workingCommand({ project: dir, done: true }, io());
    expect(existsSync(file)).toBe(false);

    expect(await runCli(['working', dir, 'building'], io())).toBe(0);
    expect(JSON.parse(readFileSync(file, 'utf8')).text).toBe('building');
    expect(await runCli(['working', dir, '--done'], io())).toBe(0);
    expect(existsSync(file)).toBe(false);
  });
});
