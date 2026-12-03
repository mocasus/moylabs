import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CliIO } from '../cli';

const sourceCandidates = [new URL('../../../../skills', import.meta.url), new URL('../skills', import.meta.url)];

const KNOWN = ['moylabs', 'moylabs-assets', 'moylabs-styles', 'moylabs-pixel', 'moylabs-voice', 'moylabs-vfx'];

function findSkillsRoot(): string {
  for (const candidate of sourceCandidates) {
    const dir = fileURLToPath(candidate);
    if (existsSync(dir) && readdirSync(dir).some((entry) => existsSync(join(dir, entry, 'SKILL.md')))) {
      return dir;
    }
  }
  throw new Error(`skills/ not found near ${fileURLToPath(import.meta.url)}`);
}

function skillNames(root: string): string[] {
  return readdirSync(root).filter((entry) => existsSync(join(root, entry, 'SKILL.md')));
}

export interface DirArgs {
  dir?: string;
}

export async function setupCommand(args: DirArgs, io: CliIO): Promise<string[]> {
  const root = findSkillsRoot();
  const names = skillNames(root);
  const targetRoot = resolve(args.dir ?? '.claude/skills');
  mkdirSync(targetRoot, { recursive: true });

  const installed: string[] = [];
  for (const name of names) {
    const source = join(root, name);
    const target = join(targetRoot, name);
    if (target === source || target.startsWith(source + sep)) {
      throw new Error('refusing to install the skill inside itself');
    }
    cpSync(source, target, { recursive: true });
    installed.push(target);
  }

  io.out(`Installed ${names.length} skill(s) to ${targetRoot}: ${names.join(', ')}`);
  io.out('Next: moylabs doctor');
  return installed;
}

export async function uninstallCommand(args: DirArgs, io: CliIO): Promise<boolean> {
  const targetRoot = resolve(args.dir ?? '.claude/skills');
  const removed: string[] = [];
  for (const name of KNOWN) {
    const target = join(targetRoot, name);
    if (existsSync(target)) {
      rmSync(target, { recursive: true, force: true });
      removed.push(name);
    }
  }
  if (removed.length === 0) {
    io.out(`No moylabs skills in ${targetRoot}`);
    return false;
  }
  io.out(`Removed ${removed.join(', ')} from ${targetRoot}`);
  io.out('To remove the CLI: npm uninstall -g moylabs');
  return true;
}

export async function updateCommand(io: CliIO): Promise<void> {
  io.out('Update moylabs with: npm install -g moylabs@latest');
  io.out('Then re-run: moylabs setup');
}
