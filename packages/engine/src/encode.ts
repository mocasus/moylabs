import type { SceneHandle } from './browser';
import { FrameRenderError, UnsupportedCodecError } from './errors';

export type VideoCodec = 'h264' | 'hevc';

export interface EncodeOptions {
  fps: number;
  codec?: VideoCodec;
  bitrate?: number;
}

export interface EncodedVideo {
  codec: VideoCodec;
  width: number;
  height: number;
  fps: number;
  frames: number;
  data: Uint8Array;
}

function macroblocks(width: number, height: number): number {
  return Math.ceil(width / 16) * Math.ceil(height / 16);
}

function h264Level(width: number, height: number, fps: number): string {
  const mb = macroblocks(width, height);
  const perSecond = mb * fps;
  if (mb <= 3600 && perSecond <= 108000) return 'avc1.42001f';
  if (mb <= 8192 && perSecond <= 245760) return 'avc1.420028';
  if (mb <= 8704 && perSecond <= 522240) return 'avc1.42002a';
  if (mb <= 36864 && perSecond <= 983040) return 'avc1.420033';
  return 'avc1.420034';
}

function hevcLevel(width: number, height: number, fps: number): string {
  const mb = macroblocks(width, height);
  const perSecond = mb * fps;
  if (mb <= 3600 && perSecond <= 108000) return 'hvc1.1.6.L93.B0';
  if (mb <= 8192 && perSecond <= 245760) return 'hvc1.1.6.L120.B0';
  return 'hvc1.1.6.L150.B0';
}

export function videoCodec(codec: VideoCodec, width: number, height: number, fps: number): string {
  return codec === 'hevc' ? hevcLevel(width, height, fps) : h264Level(width, height, fps);
}

export async function encodeScene(scene: SceneHandle, opts: EncodeOptions): Promise<EncodedVideo> {
  const codec: VideoCodec = opts.codec ?? 'h264';
  const frames = Math.max(1, Math.round(scene.total * opts.fps));
  const payload = {
    frames,
    fps: opts.fps,
    bitrate: opts.bitrate,
    codec: videoCodec(codec, scene.width, scene.height, opts.fps),
    container: codec
  };
  const result = (await scene.page.evaluate(`window.__moylabsEncode(${JSON.stringify(payload)})`)) as {
    unsupported: boolean;
    chunks: string[];
    error: { frame: number; detail: string } | null;
  };

  if (result.unsupported) throw new UnsupportedCodecError(codec);
  if (result.error) throw new FrameRenderError(result.error.frame, result.error.detail);
  const chunks = result.chunks.map((b) => Buffer.from(b, 'base64'));
  const data = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    data.set(c, offset);
    offset += c.length;
  }
  return { codec, width: scene.width, height: scene.height, fps: opts.fps, frames, data };
}

export async function encodeSceneToH264(
  scene: SceneHandle,
  opts: { fps: number; bitrate?: number }
): Promise<EncodedVideo> {
  return encodeScene(scene, { ...opts, codec: 'h264' });
}

export { h264Level as avcCodec };
