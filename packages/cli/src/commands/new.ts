import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CliIO } from '../cli';

const exampleDir = fileURLToPath(new URL('../../../../example/', import.meta.url));
const SKIP = new Set(['.moylabs', 'out', 'selection', 'selection.json']);

export async function newCommand(args: { folder: string }, io: CliIO): Promise<string> {
  const dest = resolve(args.folder);
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(exampleDir)) {
    if (SKIP.has(entry)) continue;
    cpSync(join(exampleDir, entry), join(dest, entry), { recursive: true });
  }
  io.out(`Created ${dest}`);
  io.out(`Next: moylabs render ${dest}`);
  return dest;
}
