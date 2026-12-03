import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { captionsModel, parseSrt, type SceneModel } from '@moylabs/sdk';
import type { CliIO } from '../cli';

export interface CaptionsArgs {
  srt: string;
  out: string;
  width?: number;
  height?: number;
  fontSize?: number;
  color?: string;
  background?: string;
  margin?: number;
}

export async function captionsCommand(args: CaptionsArgs, io: CliIO): Promise<SceneModel> {
  const cues = parseSrt(readFileSync(resolve(args.srt), 'utf8'));
  if (cues.length === 0) throw new Error('transcript has no cues');

  const model = captionsModel(cues, args);
  const out = resolve(args.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(model, null, 2));
  io.out(`Wrote ${out} (${cues.length} cues)`);
  return model;
}
