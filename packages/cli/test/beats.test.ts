import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { encodeWav } from '@moylabs/engine';
import { beatsCommand } from '../src/commands/beats';
import { runCli } from '../src/cli';

function clickTrack(times: number[], sampleRate = 8000, duration = 2): Float32Array {
  const samples = new Float32Array(Math.round(sampleRate * duration));
  for (const time of times) {
    const start = Math.round(time * sampleRate);
    for (let i = 0; i < 80; i++) samples[start + i] = i < 40 ? 0.8 : -0.8;
  }
  return samples;
}

describe('beatsCommand', () => {
  it('writes beats and bpm for a wav click track', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-beats-'));
    const audio = join(dir, 'click.wav');
    const out = join(dir, 'beats.json');
    writeFileSync(audio, encodeWav(clickTrack([0.5, 1.0, 1.5]), 8000));

    const result = await beatsCommand({ audio, out }, { out: () => {}, err: () => {} });
    expect(result.beats).toHaveLength(3);
    expect(result.bpm).toBe(120);

    const written = JSON.parse(readFileSync(out, 'utf8'));
    expect(written.bpm).toBe(120);
    expect(written.beats).toHaveLength(3);
    expect(await runCli(['beats', audio, out], { out: () => {}, err: () => {} })).toBe(0);
  });

  it('creates the output directory and fails cleanly for a missing input', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-beats-'));
    const audio = join(dir, 'click.wav');
    writeFileSync(audio, encodeWav(clickTrack([0.5, 1.0, 1.5]), 8000));

    const out = join(dir, 'nested', 'beats.json');
    await beatsCommand({ audio, out }, { out: () => {}, err: () => {} });
    expect(existsSync(out)).toBe(true);

    const errors: string[] = [];
    const code = await runCli(['beats', join(dir, 'missing.wav'), join(dir, 'x.json')], {
      out: () => {},
      err: (message) => errors.push(message)
    });
    expect(code).toBe(1);
    expect(errors.join('\n')).toContain('missing.wav');
  });
});
