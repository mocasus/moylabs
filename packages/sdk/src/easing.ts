import type { Ease, Keyframe } from './model';

export function easeValue(ease: Ease | undefined, p: number): number {
  const x = Math.min(1, Math.max(0, p));
  if (!ease || ease === 'linear') return x;
  if (ease === 'easeIn') return x * x * x;
  if (ease === 'easeOut') return 1 - Math.pow(1 - x, 3);
  if (ease === 'easeInOut') return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  return cubicBezier(ease[0], ease[1], ease[2], ease[3], x);
}

function cubicBezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  const bezier = (a: number, b: number, t: number) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;
  let lo = 0;
  let hi = 1;
  let t = x;
  for (let i = 0; i < 20; i++) {
    const cx = bezier(x1, x2, t);
    if (Math.abs(cx - x) < 1e-5) break;
    if (cx < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return bezier(y1, y2, t);
}

export function setKeyframe(
  frames: Keyframe[] | undefined,
  t: number,
  value: number,
  ease?: Ease
): Keyframe[] {
  const next = (frames ?? []).filter((frame) => Math.abs(frame.t - t) > 1e-6);
  next.push({ t, value, ...(ease ? { ease } : {}) });
  next.sort((a, b) => a.t - b.t);
  return next;
}

export function removeKeyframe(frames: Keyframe[], t: number): Keyframe[] {
  return frames.filter((frame) => Math.abs(frame.t - t) > 1e-6);
}

export function valueAt(frames: Keyframe[] | undefined, t: number, fallback: number): number {
  if (!frames || frames.length === 0) return fallback;
  if (t <= frames[0].t) return frames[0].value;
  const last = frames[frames.length - 1];
  if (t >= last.t) return last.value;
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i];
    const b = frames[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = b.t - a.t || 1;
      const p = easeValue(b.ease ?? a.ease, (t - a.t) / span);
      return a.value + (b.value - a.value) * p;
    }
  }
  return last.value;
}
