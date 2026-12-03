import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderCommand } from './render';
import type { CliIO } from '../cli';

export interface BenchArgs {
  frames?: number;
  width?: number;
  height?: number;
}

export interface BenchResult {
  frames: number;
  width: number;
  height: number;
  ms: number;
  fps: number;
}

function even(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0 || value % 2 !== 0) {
    throw new Error(`${name} must be a positive even integer`);
  }
  return value;
}

export async function benchCommand(args: BenchArgs, io: CliIO): Promise<BenchResult> {
  const frames = args.frames ?? 30;
  const width = even(args.width ?? 320, 'width');
  const height = even(args.height ?? 180, 'height');
  const fps = 30;
  const duration = frames / fps;
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-bench-'));

  try {
    writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps, scenes: ['scene.model.json'] }));
    writeFileSync(
      join(dir, 'scene.model.json'),
      JSON.stringify({
        version: 1,
        canvas: { width, height },
        duration,
        background: '#101010',
        layers: [
          {
            id: 'box',
            type: 'rect',
            x: width * 0.125,
            y: height * 0.25,
            width: width * 0.25,
            height: height * 0.5,
            fill: '#2c6fe0',
            keyframes: {
              x: [
                { t: 0, value: width * 0.125 },
                { t: duration, value: width * 0.625 }
              ]
            }
          }
        ]
      })
    );

    const started = performance.now();
    await renderCommand({ project: dir, out: join(dir, 'out', 'bench.mp4'), scale: 1 }, io);
    const ms = performance.now() - started;
    const result = {
      frames,
      width,
      height,
      ms: Math.round(ms),
      fps: Number((frames / (ms / 1000)).toFixed(1))
    };
    io.out(`Rendered ${frames} frames at ${width}x${height} in ${result.ms}ms (${result.fps} fps)`);
    return result;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
