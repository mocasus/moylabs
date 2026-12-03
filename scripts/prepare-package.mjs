import { cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'packages', 'moylabs');

function copy(source, target) {
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
}

copy(join(root, 'skills'), join(pkg, 'skills'));
copy(join(root, 'packages', 'app', 'public'), join(pkg, 'public'));
copy(join(root, 'packages', 'app', 'studio-dist'), join(pkg, 'studio-dist'));
