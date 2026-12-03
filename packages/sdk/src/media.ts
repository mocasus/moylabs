export function videoTime(t: number, start = 0): number {
  return Math.max(0, start + t);
}

export function spriteFrame(t: number, frameRate: number, frames: number, start = 0): number {
  if (!Number.isFinite(frameRate) || frameRate <= 0) return 0;
  if (!Number.isFinite(frames) || frames <= 0) return 0;
  const index = Math.floor(Math.max(0, t - start) * frameRate);
  return ((index % frames) + frames) % frames;
}
