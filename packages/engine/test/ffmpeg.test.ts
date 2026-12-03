import { describe, expect, it } from 'vitest';
import { buildMuxArgs, probe } from '../src/ffmpeg';
import { MissingBinaryError } from '../src/errors';

describe('buildMuxArgs', () => {
  it('reads raw h264 from stdin and tags bt709', () => {
    const args = buildMuxArgs({ width: 320, height: 180, fps: 30 }, [], 'out.mp4');
    expect(args).toContain('-f');
    expect(args[args.indexOf('-f') + 1]).toBe('h264');
    expect(args).toContain('bt709');
    expect(args).toContain('pipe:0');
  });

  it('adds delay, volume and amix when audio is present', () => {
    const args = buildMuxArgs({ width: 320, height: 180, fps: 30 }, [{ file: 'm.wav', start: 2, volume: 0.5 }], 'out.mp4');
    const filter = args[args.indexOf('-filter_complex') + 1];
    expect(filter).toContain('adelay=2000|2000');
    expect(filter).toContain('volume=0.5');
    expect(filter).toContain('amix=inputs=1');
  });

  it('maps only video when there is no audio', () => {
    const args = buildMuxArgs({ width: 320, height: 180, fps: 30 }, [], 'out.mp4');
    expect(args).toContain('0:v');
    expect(args).not.toContain('-filter_complex');
  });

  it('uses the hevc demuxer and hvc1 tag', () => {
    const args = buildMuxArgs({ width: 640, height: 360, fps: 30, codec: 'hevc' }, [], 'out.mp4');
    expect(args[args.indexOf('-f') + 1]).toBe('hevc');
    expect(args).toContain('hvc1');
  });
});

describe('probe', () => {
  it('reports a missing ffprobe binary with guidance', async () => {
    const previous = process.env.PATH;
    process.env.PATH = '';
    try {
      await expect(probe('nonexistent.mp4')).rejects.toBeInstanceOf(MissingBinaryError);
    } finally {
      process.env.PATH = previous;
    }
  });
});
