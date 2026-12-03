import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { setupCommand, uninstallCommand } from '../src/commands/setup';
import { runCli } from '../src/cli';

const io = () => ({ out: () => {}, err: () => {} });
const names = ['moylabs', 'moylabs-assets', 'moylabs-styles', 'moylabs-pixel', 'moylabs-voice', 'moylabs-vfx'];

describe('setup and uninstall', () => {
  it('installs every skill and removes them', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-setup-'));
    const targets = await setupCommand({ dir }, io());
    expect(targets).toHaveLength(names.length);
    for (const name of names) {
      expect(existsSync(join(dir, name, 'SKILL.md'))).toBe(true);
    }
    expect(existsSync(join(dir, 'moylabs', 'references', 'page-contract.md'))).toBe(true);
    expect(existsSync(join(dir, 'moylabs', 'scripts', 'selection.mjs'))).toBe(true);

    expect(await uninstallCommand({ dir }, io())).toBe(true);
    for (const name of names) {
      expect(existsSync(join(dir, name))).toBe(false);
    }
    expect(await uninstallCommand({ dir }, io())).toBe(false);
  });

  it('gives the companion skills frontmatter', () => {
    const root = resolve(import.meta.dirname, '../../../skills');
    for (const name of ['moylabs-assets', 'moylabs-styles', 'moylabs-pixel', 'moylabs-voice', 'moylabs-vfx']) {
      const text = readFileSync(join(root, name, 'SKILL.md'), 'utf8');
      expect(text).toContain(`name: ${name}`);
      expect(existsSync(join(root, name, 'scripts', 'install.mjs'))).toBe(true);
    }
    expect(existsSync(join(root, 'moylabs-pixel', 'references', 'pixel-pass.md'))).toBe(true);
  });

  it('wires the commands and update', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-setup-'));
    expect(await runCli(['setup', '--dir', dir], io())).toBe(0);
    expect(await runCli(['update'], io())).toBe(0);
    expect(await runCli(['uninstall', '--dir', dir], io())).toBe(0);
  });
});
