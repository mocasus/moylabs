import { describe, expect, it } from 'vitest';
import { formatSrt, parseSrt } from '../src/srt';

const SRT = '\uFEFF1\r\n00:00:01,000 --> 00:00:02,500\r\nHello\r\nworld\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nSecond line\r\n';

describe('srt', () => {
  it('parses a BOM/CRLF file with multi-line text', () => {
    const cues = parseSrt(SRT);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toEqual({ index: 1, start: 1, end: 2.5, text: 'Hello\nworld' });
    expect(cues[1]).toEqual({ index: 2, start: 3, end: 4, text: 'Second line' });
  });

  it('rejects a cue whose end precedes its start', () => {
    expect(() => parseSrt('1\n00:00:02,000 --> 00:00:01,000\nNo\n')).toThrow();
  });

  it('round-trips through formatSrt', () => {
    const cues = parseSrt(SRT);
    expect(parseSrt(formatSrt(cues))).toEqual(cues);
  });
});
