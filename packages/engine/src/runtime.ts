import type { Page } from 'playwright';
import { FrameRenderError } from './errors';

export const RUNTIME_SCRIPT = `
window.__moylabs = {
  async renderFrame(t) {
    try { await window.renderAt(t); return { ok: true }; }
    catch (e) { return { ok: false, error: String((e && e.stack) || e) }; }
  }
};`;

export const ENCODER_SCRIPT = `
window.__moylabsEncode = async function (options) {
  var frames = options.frames;
  var fps = options.fps;
  var bitrate = options.bitrate;
  var codec = options.codec;
  var container = options.container;
  var EncoderCtor = window.VideoEncoder;
  var FrameCtor = window.VideoFrame;
  if (!EncoderCtor || !FrameCtor) {
    return { unsupported: false, chunks: [], error: { frame: 0, detail: 'WebCodecs is not available on this page' } };
  }
  var canvas = document.getElementById('c');
  var config = {
    codec: codec,
    width: canvas.width,
    height: canvas.height,
    bitrate: bitrate || 6000000,
    framerate: fps
  };
  if (container === 'hevc') config.hevc = { format: 'annexb' };
  else config.avc = { format: 'annexb' };
  var support = await EncoderCtor.isConfigSupported(config).catch(function () { return { supported: false }; });
  if (!support || !support.supported) return { unsupported: true, chunks: [], error: null };
  var toBase64 = function (buf) {
    var binary = '';
    for (var i = 0; i < buf.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  };
  var chunks = [];
  var encodeError = null;
  var encoder = new EncoderCtor({
    output: function (chunk) {
      var buf = new Uint8Array(chunk.byteLength);
      chunk.copyTo(buf);
      chunks.push(toBase64(buf));
    },
    error: function (e) { encodeError = e; }
  });
  encoder.configure(config);
  for (var i = 0; i < frames; i++) {
    var rendered = await window.__moylabs.renderFrame(i / fps);
    if (!rendered.ok) return { unsupported: false, chunks: chunks, error: { frame: i, detail: String(rendered.error) } };
    var frame = new FrameCtor(canvas, {
      timestamp: Math.round((i / fps) * 1000000),
      duration: Math.round(1000000 / fps)
    });
    encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
    frame.close();
    if (encoder.encodeQueueSize > 8) {
      await new Promise(function (resolve) { setTimeout(resolve, 0); });
    }
  }
  await encoder.flush();
  encoder.close();
  if (encodeError) return { unsupported: false, chunks: chunks, error: { frame: -1, detail: String(encodeError) } };
  return { unsupported: false, chunks: chunks, error: null };
};`;

export async function renderFrame(page: Page, t: number, frame = Math.round(t * 30)): Promise<void> {
  const result = (await page.evaluate(
    `window.__moylabs.renderFrame(${JSON.stringify(t)})`
  )) as { ok: boolean; error?: string };
  if (!result.ok) throw new FrameRenderError(frame, result.error ?? 'unknown error');
}
