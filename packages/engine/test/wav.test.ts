import { describe, expect, it } from 'vitest';
import { encodeWav, parseWav } from '../src/wav';

describe('wav', () => {
  it('round-trips mono 16-bit samples', () => {
    const samples = Float32Array.from([0, 0.5, -0.5, 1, -1]);
    const parsed = parseWav(encodeWav(samples, 8000));
    expect(parsed.sampleRate).toBe(8000);
    expect(parsed.channels).toBe(1);
    expect(parsed.samples[0]).toBeCloseTo(0, 5);
    expect(parsed.samples[1]).toBeCloseTo(0.5, 4);
    expect(parsed.samples[2]).toBeCloseTo(-0.5, 4);
    expect(parsed.samples[3]).toBeCloseTo(1, 4);
    expect(parsed.samples[4]).toBeCloseTo(-1, 4);
  });

  it('rejects a buffer that is not a RIFF wav', () => {
    expect(() => parseWav(Buffer.from('not a wav'))).toThrow();
  });
});
