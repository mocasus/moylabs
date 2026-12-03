import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CliIO } from '../cli';

export interface MediaToolArgs {
  input: string;
  out: string;
  cmd?: string;
}

function run(name: string, env: string, args: MediaToolArgs): string {
  const input = resolve(args.input);
  const out = resolve(args.out);
  const template = args.cmd ?? process.env[env];
  if (!template) {
    throw new Error(`no ${name} tool configured; pass --cmd "..." or set ${env}`);
  }
  const command = template.replaceAll('{in}', input).replaceAll('{out}', out);
  execSync(command, { stdio: 'inherit' });
  if (!existsSync(out)) throw new Error(`${name} tool did not write ${out}`);
  return out;
}

function finish(name: string, env: string, args: MediaToolArgs, io: CliIO): string {
  const out = run(name, env, args);
  io.out(`Wrote ${out}`);
  return out;
}

export async function depthCommand(args: MediaToolArgs, io: CliIO): Promise<string> {
  return finish('depth', 'MOYLABS_DEPTH_TOOL', args, io);
}

export async function matteCommand(args: MediaToolArgs, io: CliIO): Promise<string> {
  return finish('matte', 'MOYLABS_MATTE_TOOL', args, io);
}

export async function trackCommand(args: MediaToolArgs, io: CliIO): Promise<string> {
  return finish('track', 'MOYLABS_TRACK_TOOL', args, io);
}
