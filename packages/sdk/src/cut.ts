import type { Cue } from './srt';

export interface Range {
  start: number;
  end: number;
}

export interface CutPlan {
  keep: Range[];
  removed: Range[];
  duration: number;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

export function cutPauses(cues: Cue[], maxGap = 0.5): CutPlan {
  const sorted = [...cues].sort((a, b) => a.start - b.start);
  const keep: Range[] = [];
  for (const cue of sorted) {
    const last = keep[keep.length - 1];
    if (last && round(cue.start - last.end) <= maxGap) {
      last.end = Math.max(last.end, cue.end);
    } else {
      keep.push({ start: cue.start, end: cue.end });
    }
  }

  const removed: Range[] = [];
  for (let i = 1; i < keep.length; i++) {
    removed.push({ start: keep[i - 1].end, end: keep[i].start });
  }
  const duration = keep.reduce((sum, range) => sum + (range.end - range.start), 0);
  return { keep, removed, duration: round(duration) };
}

export function retimeCues(cues: Cue[], keep: Range[]): Cue[] {
  let offset = 0;
  const segments = keep.map((range) => {
    const segment = { start: range.start, end: range.end, offset };
    offset += range.end - range.start;
    return segment;
  });

  return cues.map((cue) => {
    const segment = segments.find((item) => cue.start >= item.start && cue.start < item.end) ?? segments[segments.length - 1];
    if (!segment) return cue;
    const shift = segment.offset - segment.start;
    return {
      ...cue,
      start: round(Math.max(0, cue.start + shift)),
      end: round(Math.max(0, cue.end + shift))
    };
  });
}
