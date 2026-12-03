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
  const result = (await scene.page.evaluate(
    async ({ frames, fps, bitrate, codec }) => {
      const EncoderCtor = (window as any).VideoEncoder;
      const FrameCtor = (window as any).VideoFrame;
      if (!EncoderCtor || !FrameCtor) throw new Error('WebCodecs is not available on this page');
      const canvas = document.getElementById('c') as HTMLCanvasElement;
      const toBase64 = (buf: Uint8Array) => {
        let binary = '';
        for (let i = 0; i < buf.length; i += 0x8000) binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        return btoa(binary);
      };
      const chunks: string[] = [];
      const encoder = new EncoderCtor({
        output: (chunk: any) => {
          const buf = new Uint8Array(chunk.byteLength);
          chunk.copyTo(buf);
          chunks.push(toBase64(buf));
        },
        error: (error: unknown) => {
          throw error;
        }
      });
      encoder.configure({
        codec,
        width: canvas.width,
        height: canvas.height,
        bitrate: bitrate ?? 6_000_000,
        framerate: fps,
        avc: { format: 'annexb' }
      });
      for (let i = 0; i < frames; i++) {
        const rendered = await (window as any).__moylabs.renderFrame(i / fps);
        if (!rendered.ok) return { chunks, error: { frame: i, detail: String(rendered.error) } };
        const frame = new FrameCtor(canvas, {
          timestamp: Math.round((i / fps) * 1e6),
          duration: Math.round(1e6 / fps)
        });
        encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
        frame.close();
        if (encoder.encodeQueueSize > 8) await new Promise((resolve) => setTimeout(resolve, 0));
      }
      await encoder.flush();
      encoder.close();
      return { chunks, error: null };
    },
    { frames, fps: opts.fps, bitrate: opts.bitrate, codec }
  )) as { chunks: string[]; error: { frame: number; detail: string } | null };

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
