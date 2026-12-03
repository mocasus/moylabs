import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EncodedVideo } from './encode';
import { MissingBinaryError } from './errors';

interface Audio {
  file: string;
  start: number;
  volume: number;
}

const FFMPEG_HINT = 'Install ffmpeg and ensure it is on PATH, or run `moylabs doctor`.';

export function buildMuxArgs(
  input: { width: number; height: number; fps: number; codec?: 'h264' | 'hevc' },
  audio: Audio[],
  out: string
): string[] {
  const codec = input.codec ?? 'h264';
  const args = ['-y', '-f', codec, '-framerate', String(input.fps), '-i', 'pipe:0'];
  for (const track of audio) args.push('-i', track.file);
  args.push('-map', '0:v');
  if (audio.length > 0) {
    const filters = audio.map(
      (track, i) =>
        `[${i + 1}:a]adelay=${Math.round(track.start * 1000)}|${Math.round(track.start * 1000)},volume=${track.volume}[a${i}]`
    );
    const mix = audio.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${audio.length}:normalize=0[aout]`;
    args.push('-filter_complex', [...filters, mix].join(';'), '-map', '[aout]', '-c:a', 'aac', '-b:a', '320k');
  }
  args.push('-c:v', 'copy');
  if (codec === 'hevc') args.push('-tag:v', 'hvc1');
  args.push('-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', out);
  return args;
}

function run(binary: string, args: string[], stdin?: Uint8Array): Promise<void> {
  return new Promise((done, fail) => {
    const child = spawn(binary, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => {
      stderr += String(d);
    });
    child.on('error', (e: NodeJS.ErrnoException) => {
      if (e.code === 'ENOENT') fail(new MissingBinaryError(binary, FFMPEG_HINT));
      else fail(e);
    });
    child.on('close', (code) => (code === 0 ? done() : fail(new Error(`${binary} exited ${code}: ${stderr.slice(-2000)}`))));
    if (stdin && child.stdin) child.stdin.end(stdin);
    else child.stdin?.end();
  });
}

export async function muxEncoded(video: EncodedVideo, audio: Audio[], out: string): Promise<void> {
  await run('ffmpeg', buildMuxArgs(video, audio, out), video.data);
}

export async function muxH264(video: EncodedVideo, audio: Audio[], out: string): Promise<void> {
  await muxEncoded({ ...video, codec: 'h264' }, audio, out);
}

export async function muxVideoWithAudio(videoPath: string, audio: Audio[], out: string): Promise<void> {
  const args = ['-y', '-i', videoPath];
  for (const track of audio) args.push('-i', track.file);
  args.push('-map', '0:v');
  if (audio.length > 0) {
    const filters = audio.map(
      (track, i) =>
        `[${i + 1}:a]adelay=${Math.round(track.start * 1000)}|${Math.round(track.start * 1000)},volume=${track.volume}[a${i}]`
    );
    args.push(
      '-filter_complex',
      [...filters, audio.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${audio.length}:normalize=0[aout]`].join(';'),
      '-map',
      '[aout]',
      '-c:a',
      'aac',
      '-b:a',
      '320k'
    );
  }
  args.push('-c:v', 'copy', out);
  await run('ffmpeg', args);
}

export async function encodeProresFrames(pattern: string, fps: number, out: string): Promise<void> {
  await run('ffmpeg', [
    '-y',
    '-framerate',
    String(fps),
    '-i',
    pattern,
    '-c:v',
    'prores_ks',
    '-profile:v',
    '4444',
    '-pix_fmt',
    'yuva444p10le',
    '-vendor',
    'apl0',
    '-movflags',
    '+faststart',
    out
  ]);
}

export async function concatParts(parts: string[], out: string): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-concat-'));
  const list = join(dir, 'list.txt');
  writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  await run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', out]);
}

export async function probe(
  file: string
): Promise<{ codec: string; width: number; height: number; frames: number; hasAudio: boolean; pixFmt: string }> {
  const args = [
    '-v',
    'error',
    '-show_entries',
    'stream=codec_type,codec_name,width,height,nb_frames,pix_fmt',
    '-of',
    'json',
    file
  ];
  const json = await new Promise<string>((done, fail) => {
    const child = spawn('ffprobe', args);
    let out = '';
    child.stdout.on('data', (d) => {
      out += String(d);
    });
    child.on('error', (e: NodeJS.ErrnoException) =>
      e.code === 'ENOENT' ? fail(new MissingBinaryError('ffprobe', FFMPEG_HINT)) : fail(e)
    );
    child.on('close', (code) => (code === 0 ? done(out) : fail(new Error(`ffprobe exited ${code}`))));
  });
  const parsed = JSON.parse(json) as {
    streams: {
      codec_type: string;
      codec_name?: string;
      width?: number;
      height?: number;
      nb_frames?: string;
      pix_fmt?: string;
    }[];
  };
  const video = parsed.streams.find((s) => s.codec_type === 'video');
  return {
    codec: video?.codec_name ?? '',
    width: video?.width ?? 0,
    height: video?.height ?? 0,
    frames: Number(video?.nb_frames ?? 0),
    hasAudio: parsed.streams.some((s) => s.codec_type === 'audio'),
    pixFmt: video?.pix_fmt ?? ''
  };
}
