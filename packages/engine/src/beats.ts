export interface BeatOptions {
  frameSeconds?: number;
  threshold?: number;
  minGapSeconds?: number;
}

export function detectBeats(samples: Float32Array, sampleRate: number, options: BeatOptions = {}): number[] {
  const frame = Math.max(1, Math.round((options.frameSeconds ?? 0.01) * sampleRate));
  const threshold = options.threshold ?? 0.25;
  const minGap = options.minGapSeconds ?? 0.12;
  const count = Math.ceil(samples.length / frame);
  if (count === 0) return [];

  const energies = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    let sum = 0;
    let n = 0;
    const start = i * frame;
    const end = Math.min(start + frame, samples.length);
    for (let j = start; j < end; j++) {
      const value = samples[j];
      sum += value * value;
      n++;
    }
    energies[i] = n > 0 ? sum / n : 0;
  }

  const lag = Math.max(1, Math.round(0.05 * sampleRate / frame));
  const flux = new Float64Array(count);
  let peak = 0;
  for (let i = 0; i < count; i++) {
    let sum = 0;
    let n = 0;
    for (let j = Math.max(0, i - lag); j < i; j++) {
      sum += energies[j];
      n++;
    }
    const before = n > 0 ? sum / n : 0;
    const rise = energies[i] - before;
    if (rise > 0) {
      flux[i] = rise;
      if (rise > peak) peak = rise;
    }
  }
  if (peak === 0) return [];

  const beats: number[] = [];
  let last = -Infinity;
  for (let i = 0; i < count; i++) {
    if (flux[i] < threshold * peak) continue;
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
  const middle = Math.floor(gaps.length / 2);
  const median = gaps.length % 2 === 1 ? gaps[middle] : (gaps[middle - 1] + gaps[middle]) / 2;
  return median > 0 ? Math.round(60 / median) : null;
}
