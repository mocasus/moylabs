import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { bpmFromBeats, detectBeats, parseWav } from '@moylabs/engine';
import type { CliIO } from '../cli';

export interface BeatsArgs {
  audio: string;
  out: string;
}

export interface BeatsResult {
  beats: number[];
  bpm: number | null;
}

export async function beatsCommand(args: BeatsArgs, io: CliIO): Promise<BeatsResult> {
  const audio = resolve(args.audio);
  let buffer = readFileSync(audio);
  let temporary: string | undefined;

  if (buffer.toString('ascii', 0, 4) !== 'RIFF') {
    temporary = join(tmpdir(), `moylabs-beats-${process.pid}-${Date.now()}.wav`);
    execFileSync('ffmpeg', ['-y', '-i', audio, '-ac', '1', '-ar', '22050', temporary], { stdio: 'ignore' });
    buffer = readFileSync(temporary);
  }

  try {
    const wav = parseWav(buffer);
    const beats = detectBeats(wav.samples, wav.sampleRate);
    const bpm = bpmFromBeats(beats);
    const out = resolve(args.out);
    writeFileSync(
      out,
      JSON.stringify({ audio: args.audio, bpm, beats: beats.map((time) => Number(time.toFixed(3))) }, null, 2)
    );
    io.out(`Wrote ${out} (${beats.length} beats${bpm ? `, ${bpm} bpm` : ''})`);
    return { beats, bpm };
  } finally {
    if (temporary) rmSync(temporary, { force: true });
  }
}
