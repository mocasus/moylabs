import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { cutPauses, formatSrt, parseSrt, retimeCues, type CutPlan } from '@moylabs/sdk';
import type { CliIO } from '../cli';

export interface CutArgs {
  srt: string;
  out: string;
  maxGap?: number;
  retimed?: string;
}

export async function cutCommand(args: CutArgs, io: CliIO): Promise<CutPlan> {
  const cues = parseSrt(readFileSync(resolve(args.srt), 'utf8'));
  if (cues.length === 0) throw new Error('transcript has no cues');

  const plan = cutPauses(cues, args.maxGap ?? 0.5);
  const out = resolve(args.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(plan, null, 2));

  if (args.retimed) {
    const retimed = resolve(args.retimed);
    mkdirSync(dirname(retimed), { recursive: true });
    writeFileSync(retimed, formatSrt(retimeCues(cues, plan.keep)));
  }

  io.out(`Wrote ${out} (${plan.removed.length} pause(s) removed, ${plan.duration.toFixed(2)}s)`);
  return plan;
}
