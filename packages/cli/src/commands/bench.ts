import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderCommand } from './render';
import type { CliIO } from '../cli';

export interface BenchArgs {
  frames?: number;
}

export interface BenchResult {
  frames: number;
  ms: number;
  fps: number;
}

export async function benchCommand(args: BenchArgs, io: CliIO): Promise<BenchResult> {
  const frames = args.frames ?? 30;
  const fps = 30;
  const duration = frames / fps;
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-bench-'));

  try {
    writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps, scenes: ['scene.model.json'] }));
    writeFileSync(
      join(dir, 'scene.model.json'),
      JSON.stringify({
        version: 1,
        canvas: { width: 320, height: 180 },
        duration,
        background: '#101010',
        layers: [
          {
            id: 'box',
            type: 'rect',
            x: 40,
            y: 50,
            width: 80,
            height: 80,
            fill: '#2c6fe0',
            keyframes: {
              x: [
                { t: 0, value: 40 },
                { t: duration, value: 200 }
              ]
            }
          }
        ]
      })
    );

    const started = performance.now();
    await renderCommand({ project: dir, out: join(dir, 'out', 'bench.mp4'), scale: 1 }, io);
    const ms = performance.now() - started;
    const result = { frames, ms: Math.round(ms), fps: Number((frames / (ms / 1000)).toFixed(1)) };
    io.out(`Rendered ${frames} frames in ${result.ms}ms (${result.fps} fps)`);
    return result;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
