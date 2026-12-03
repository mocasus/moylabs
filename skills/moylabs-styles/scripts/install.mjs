import { cpSync, mkdirSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const skillDir = resolve(here, '..');
const name = basename(skillDir);
const targetRoot = resolve(process.argv[2] ?? '.claude/skills');
const target = join(targetRoot, name);
const normalize = (value) => (process.platform === 'win32' ? value.toLowerCase() : value);

if (normalize(target) === normalize(skillDir) || normalize(target).startsWith(normalize(skillDir + sep))) {
  console.error('Refusing to install the skill inside itself.');
  process.exit(1);
}

mkdirSync(targetRoot, { recursive: true });
cpSync(skillDir, target, { recursive: true });
console.log(`Installed ${name} skill to ${target}`);
