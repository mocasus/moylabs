import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CliIO } from '../cli';

const candidates = [
  new URL('../../../../skills/moylabs', import.meta.url),
  new URL('../skills/moylabs', import.meta.url),
  new URL('../../skills/moylabs', import.meta.url)
];

function findSkillDir(): string {
  for (const candidate of candidates) {
    const dir = fileURLToPath(candidate);
    if (existsSync(join(dir, 'SKILL.md'))) return dir;
  }
  throw new Error(`skill package not found near ${fileURLToPath(import.meta.url)}`);
}

export interface DirArgs {
  dir?: string;
}

export async function setupCommand(args: DirArgs, io: CliIO): Promise<string> {
  const skillDir = findSkillDir();
  const targetRoot = resolve(args.dir ?? '.claude/skills');
  const target = join(targetRoot, 'moylabs');
  if (target === skillDir || target.startsWith(skillDir + sep)) {
    throw new Error('refusing to install the skill inside itself');
  }
  mkdirSync(targetRoot, { recursive: true });
  cpSync(skillDir, target, { recursive: true });
  io.out(`Installed moylabs skill to ${target}`);
  io.out('Next: moylabs doctor');
  return target;
}

export async function uninstallCommand(args: DirArgs, io: CliIO): Promise<boolean> {
  const target = join(resolve(args.dir ?? '.claude/skills'), 'moylabs');
  if (!existsSync(target)) {
    io.out(`No moylabs skill at ${target}`);
    return false;
  }
  rmSync(target, { recursive: true, force: true });
  io.out(`Removed ${target}`);
  io.out('To remove the CLI: npm uninstall -g moylabs');
  return true;
}

export async function updateCommand(io: CliIO): Promise<void> {
  io.out('Update moylabs with: npm install -g moylabs@latest');
  io.out('Then re-run: moylabs setup');
}
