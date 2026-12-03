import { describe, expect, it } from 'vitest';
import { cutPauses, retimeCues } from '../src/cut';
import { formatSrt, parseSrt } from '../src/srt';

const cues = [
  { index: 1, start: 0, end: 1, text: 'a' },
  { index: 2, start: 3, end: 4, text: 'b' },
  { index: 3, start: 4.2, end: 5, text: 'c' }
];

describe('cut', () => {
  it('merges small gaps and removes large pauses', () => {
    const plan = cutPauses(cues, 0.5);
    expect(plan.keep).toEqual([
      { start: 0, end: 1 },
      { start: 3, end: 5 }
    ]);
    expect(plan.removed).toEqual([{ start: 1, end: 3 }]);
    expect(plan.duration).toBe(3);
  });

  it('merges a gap exactly at maxGap', () => {
    const plan = cutPauses(
      [
        { index: 1, start: 0, end: 1, text: 'a' },
        { index: 2, start: 1.3, end: 2, text: 'b' }
      ],
      0.3
    );
    expect(plan.keep).toEqual([{ start: 0, end: 2 }]);
    expect(plan.removed).toEqual([]);
  });

  it('round-trips a retimed srt', () => {
    const plan = cutPauses(cues, 0.5);
    const retimed = retimeCues(cues, plan.keep);
    expect(parseSrt(formatSrt(retimed))).toEqual(retimed);
  });

  it('retimes cues into the compacted timeline', () => {
    const plan = cutPauses(cues, 0.5);
    expect(retimeCues(cues, plan.keep).map((cue) => [cue.start, cue.end])).toEqual([
      [0, 1],
      [1, 2],
      [2.2, 3]
    ]);
  });
});
