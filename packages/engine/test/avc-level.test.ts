import { describe, expect, it } from 'vitest';
import { avcCodec } from '../src/encode';

describe('avcCodec', () => {
  it('uses level 3.1 for 720p-class frames', () => {
    expect(avcCodec(320, 180, 30)).toBe('avc1.42001f');
    expect(avcCodec(1280, 720, 30)).toBe('avc1.42001f');
  });

  it('uses level 4.0 for 1080p30', () => {
    expect(avcCodec(1920, 1080, 30)).toBe('avc1.420028');
  });

  it('uses level 4.2 for 1080p60', () => {
    expect(avcCodec(1920, 1080, 60)).toBe('avc1.42002a');
  });

  it('uses level 5.1 for 4K30', () => {
    expect(avcCodec(3840, 2160, 30)).toBe('avc1.420033');
  });
});
