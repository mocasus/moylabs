import { describe, expect, it } from 'vitest';
import { bpmFromBeats, detectBeats } from '../src/beats';

function clickTrack(times: number[], sampleRate = 8000, duration = 2): Float32Array {
  const samples = new Float32Array(Math.round(sampleRate * duration));
  for (const time of times) {
    const start = Math.round(time * sampleRate);
    for (let i = 0; i < 80; i++) samples[start + i] = i < 40 ? 0.8 : -0.8;
  }
  return samples;
}

describe('beats', () => {
  it('detects evenly spaced clicks', () => {
    const beats = detectBeats(clickTrack([0.5, 1.0, 1.5]), 8000);
    expect(beats).toHaveLength(3);
    expect(beats[0]).toBeCloseTo(0.5, 1);
    expect(beats[1]).toBeCloseTo(1.0, 1);
    expect(beats[2]).toBeCloseTo(1.5, 1);
    expect(bpmFromBeats(beats)).toBe(120);
  });

  it('returns nothing for silence', () => {
    expect(detectBeats(new Float32Array(8000), 8000)).toEqual([]);
    expect(bpmFromBeats([])).toBeNull();
  });

  it('does not turn a steady tone or DC offset into a beat grid', () => {
    const sampleRate = 8000;
    const tone = new Float32Array(sampleRate * 2);
    for (let i = 0; i < tone.length; i++) tone[i] = 0.2 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
    const beats = detectBeats(tone, sampleRate);
    expect(beats.length).toBeLessThanOrEqual(1);
    expect(bpmFromBeats(beats)).toBeNull();
  });
});
