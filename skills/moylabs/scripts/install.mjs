import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const skillDir = resolve(here, '..');
const targetRoot = resolve(process.argv[2] ?? '.claude/skills');
const target = join(targetRoot, 'moylabs');

if (target === skillDir || target.startsWith(skillDir + sep)) {
  console.error('Refusing to install the skill inside itself.');
  process.exit(1);
}

mkdirSync(targetRoot, { recursive: true });
cpSync(skillDir, target, { recursive: true });
console.log(`Installed moylabs skill to ${target}`);
