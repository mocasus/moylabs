import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { CliIO } from '../cli';

export interface WorkingArgs {
  project: string;
  text?: string;
  done?: boolean;
}

export async function workingCommand(args: WorkingArgs, io: CliIO): Promise<void> {
  const target = resolve(args.project);
  const projectDir = statSync(target).isDirectory() ? target : dirname(target);
  const file = join(projectDir, '.moylabs', 'working.json');

  if (args.done || !args.text || args.text.trim() === '') {
    rmSync(file, { force: true });
    io.out('Cleared working status');
    return;
  }

  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ text: args.text.trim(), at: Date.now() }, null, 2));
  io.out(`Working: ${args.text.trim()}`);
}
