import { cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'packages', 'cli', 'skills');

rmSync(target, { recursive: true, force: true });
cpSync(join(root, 'skills'), target, { recursive: true });
