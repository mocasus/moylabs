import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { encodeWav } from '@moylabs/engine';
import { beatsCommand } from '../src/commands/beats';

function clickTrack(times: number[], sampleRate = 8000, duration = 2): Float32Array {
  const samples = new Float32Array(Math.round(sampleRate * duration));
  for (const time of times) {
    const start = Math.round(time * sampleRate);
    for (let i = 0; i < 80; i++) samples[start + i] = i < 40 ? 0.8 : -0.8;
  }
  return samples;
}

describe('beats conversion', () => {
  it('converts a non-wav input with ffmpeg', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-beats-mp3-'));
    const wav = join(dir, 'click.wav');
    const mp3 = join(dir, 'click.mp3');
    writeFileSync(wav, encodeWav(clickTrack([0.5, 1.0, 1.5]), 8000));
    execFileSync('ffmpeg', ['-y', '-i', wav, mp3], { stdio: 'ignore' });

    const result = await beatsCommand({ audio: mp3, out: join(dir, 'beats.json') }, { out: () => {}, err: () => {} });
    expect(result.beats.length).toBe(3);
    expect(result.bpm).toBeGreaterThanOrEqual(118);
    expect(result.bpm).toBeLessThanOrEqual(122);
  }, 60000);
});
