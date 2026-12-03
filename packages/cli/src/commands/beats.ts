import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { MissingBinaryError, bpmFromBeats, detectBeats, parseWav, type WavData } from '@moylabs/engine';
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
  let temporary: string | undefined;

  try {
    const buffer = readFileSync(audio);
    let wav: WavData;
    try {
      wav = parseWav(buffer);
    } catch {
      temporary = join(tmpdir(), `moylabs-beats-${process.pid}-${Date.now()}.wav`);
      try {
        execFileSync('ffmpeg', ['-y', '-i', audio, '-ac', '1', '-ar', '22050', temporary], {
          stdio: ['ignore', 'ignore', 'pipe']
        });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          throw new MissingBinaryError('ffmpeg', 'Install ffmpeg and run `moylabs doctor`.');
        }
        throw new Error(`ffmpeg could not decode ${args.audio}`);
      }
      wav = parseWav(readFileSync(temporary));
    }

    const beats = detectBeats(wav.samples, wav.sampleRate).map((time) => Number(time.toFixed(3)));
    const bpm = bpmFromBeats(beats);
    const out = resolve(args.out);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify({ audio: args.audio, bpm, beats }, null, 2));
    io.out(`Wrote ${out} (${beats.length} beats${bpm ? `, ${bpm} bpm` : ''})`);
    return { beats, bpm };
  } finally {
    if (temporary) rmSync(temporary, { force: true });
  }
}
