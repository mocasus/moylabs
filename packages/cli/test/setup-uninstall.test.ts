import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setupCommand, uninstallCommand } from '../src/commands/setup';
import { runCli } from '../src/cli';

const io = () => ({ out: () => {}, err: () => {} });

describe('setup and uninstall', () => {
  it('installs and removes the skill', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-setup-'));
    const target = await setupCommand({ dir }, io());
    expect(existsSync(join(target, 'SKILL.md'))).toBe(true);
    expect(existsSync(join(target, 'references', 'page-contract.md'))).toBe(true);
    expect(existsSync(join(target, 'scripts', 'selection.mjs'))).toBe(true);

    expect(await uninstallCommand({ dir }, io())).toBe(true);
    expect(existsSync(target)).toBe(false);
    expect(await uninstallCommand({ dir }, io())).toBe(false);
  });

  it('wires the commands and update', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-setup-'));
    expect(await runCli(['setup', '--dir', dir], io())).toBe(0);
    expect(await runCli(['update'], io())).toBe(0);
    expect(await runCli(['uninstall', '--dir', dir], io())).toBe(0);
  });
});
