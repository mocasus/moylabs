import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SceneHandle } from './browser';
import { encodeProresFrames } from './ffmpeg';
import { renderFrame } from './runtime';

export interface CapturedVideo {
  path: string;
  width: number;
  height: number;
  frames: number;
}

export async function captureProres(
  scene: SceneHandle,
  opts: { fps: number; frames: number; dir: string }
): Promise<CapturedVideo> {
  const framesDir = join(opts.dir, 'frames');
  mkdirSync(framesDir, { recursive: true });

  for (let i = 0; i < opts.frames; i++) {
    await renderFrame(scene.page, i / opts.fps, i);
    const dataUrl = (await scene.page.evaluate(
      () => (document.getElementById('c') as HTMLCanvasElement).toDataURL('image/png')
    )) as string;
    const file = join(framesDir, `frame-${String(i).padStart(5, '0')}.png`);
    writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  }

  const out = join(opts.dir, 'scene.mov');
  await encodeProresFrames(join(framesDir, 'frame-%05d.png'), opts.fps, out);
  rmSync(framesDir, { recursive: true, force: true });
  return { path: out, width: scene.width, height: scene.height, frames: opts.frames };
}
