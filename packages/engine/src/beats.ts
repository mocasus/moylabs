export interface BeatOptions {
  frameSeconds?: number;
  threshold?: number;
  minGapSeconds?: number;
}

export function detectBeats(samples: Float32Array, sampleRate: number, options: BeatOptions = {}): number[] {
  const frame = Math.max(1, Math.round((options.frameSeconds ?? 0.01) * sampleRate));
  const threshold = options.threshold ?? 0.3;
  const minGap = options.minGapSeconds ?? 0.12;
  const count = Math.floor(samples.length / frame);
  if (count === 0) return [];

  const energies = new Float64Array(count);
  let peak = 0;
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let j = 0; j < frame; j++) {
      const value = samples[i * frame + j];
      sum += value * value;
    }
    energies[i] = sum / frame;
    if (energies[i] > peak) peak = energies[i];
  }
  if (peak === 0) return [];

  const beats: number[] = [];
  let last = -Infinity;
  for (let i = 0; i < count; i++) {
    if (energies[i] < threshold * peak) continue;
    const time = (i * frame) / sampleRate;
    if (time - last < minGap) continue;
    beats.push(time);
    last = time;
  }
  return beats;
}

export function bpmFromBeats(beats: number[]): number | null {
  if (beats.length < 2) return null;
  const gaps: number[] = [];
  for (let i = 1; i < beats.length; i++) gaps.push(beats[i] - beats[i - 1]);
  gaps.sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  return median > 0 ? Math.round(60 / median) : null;
}
