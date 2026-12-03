import type { SceneHandle } from './browser';
import { FrameRenderError } from './errors';

export interface EncodeOptions {
  fps: number;
  bitrate?: number;
}

export interface EncodedVideo {
  codec: 'h264';
  width: number;
  height: number;
  fps: number;
  frames: number;
  data: Uint8Array;
}

function level(width: number, height: number, fps: number): string {
  const macroblocks = Math.ceil(width / 16) * Math.ceil(height / 16);
  const perSecond = macroblocks * fps;
  if (macroblocks <= 3600 && perSecond <= 108000) return 'avc1.42001f';
  if (macroblocks <= 8192 && perSecond <= 245760) return 'avc1.420028';
  if (macroblocks <= 8704 && perSecond <= 522240) return 'avc1.42002a';
  if (macroblocks <= 36864 && perSecond <= 983040) return 'avc1.420033';
  return 'avc1.420034';
}

export function avcCodec(width: number, height: number, fps: number): string {
  return level(width, height, fps);
}

export async function encodeSceneToH264(scene: SceneHandle, opts: EncodeOptions): Promise<EncodedVideo> {
  const frames = Math.max(1, Math.round(scene.total * opts.fps));
  const codec = avcCodec(scene.width, scene.height, opts.fps);
  const payload = { frames, fps: opts.fps, bitrate: opts.bitrate, codec };
  const result = (await scene.page.evaluate(`window.__moylabsEncode(${JSON.stringify(payload)})`)) as {
    chunks: string[];
    error: { frame: number; detail: string } | null;
  };

  if (result.error) throw new FrameRenderError(result.error.frame, result.error.detail);
  const chunks = result.chunks.map((b) => Buffer.from(b, 'base64'));
  const data = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    data.set(c, offset);
    offset += c.length;
  }
  return { codec: 'h264', width: scene.width, height: scene.height, fps: opts.fps, frames, data };
}
