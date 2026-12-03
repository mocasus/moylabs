import { describe, expect, it } from 'vitest';
import { videoCodec } from '../src/encode';

describe('videoCodec', () => {
  it('maps h264 levels by resolution and fps', () => {
    expect(videoCodec('h264', 1280, 720, 30)).toBe('avc1.42001f');
    expect(videoCodec('h264', 1920, 1080, 30)).toBe('avc1.420028');
    expect(videoCodec('h264', 1920, 1080, 60)).toBe('avc1.42002a');
  });

  it('maps hevc levels by resolution and fps', () => {
    expect(videoCodec('hevc', 1280, 720, 30)).toBe('hvc1.1.6.L93.B0');
    expect(videoCodec('hevc', 1920, 1080, 30)).toBe('hvc1.1.6.L120.B0');
    expect(videoCodec('hevc', 3840, 2160, 30)).toBe('hvc1.1.6.L150.B0');
  });
});
