import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { resolveAudio, resolveConfig, resolveScenes, loadProject, type Codec } from '@moylabs/core';
import {
  startStaticServer,
  launchChrome,
  openScene,
  encodeScene,
  muxEncoded,
  muxVideoWithAudio,
  concatParts,
  mapConcurrent
} from '@moylabs/engine';
import type { CliIO } from '../cli';

export interface RenderArgs {
  project: string;
  out?: string;
  scale?: number;
  codec?: Codec | 'auto';
  bitrate?: number;
  parallel?: number;
  chromePath?: string;
}

export async function renderCommand(args: RenderArgs, io: CliIO): Promise<string> {
  const target = resolve(args.project);
  const projectPath = statSync(target).isDirectory() ? join(target, 'project.json') : target;
  const projectDir = dirname(projectPath);
  const project = loadProject(projectPath);
  const scenes = resolveScenes(project, projectDir);
  const audio = resolveAudio(project, projectDir);
  const config = resolveConfig(project, {
    scale: args.scale,
    codec: args.codec,
    bitrate: args.bitrate,
    parallel: args.parallel
  });
  if (config.codec === 'prores4444') {
    throw new Error('prores4444 is not available yet; use h264 or hevc.');
  }
  const out = args.out ? resolve(args.out) : join(projectDir, 'out', 'video.mp4');
  mkdirSync(dirname(out), { recursive: true });

  const workDir = mkdtempSync(join(tmpdir(), 'moylabs-render-'));
  try {
    const server = await startStaticServer(projectDir, { port: 0 });
    let rendered: { part: string; width: number; height: number }[];
    try {
      rendered = await mapConcurrent(scenes, config.parallel, async (scene) => {
        const session = await launchChrome({ chromePath: args.chromePath });
        try {
          const rel = relative(projectDir, scene.path).split(/[\\/]/).map(encodeURIComponent).join('/');
          io.out(`Scene ${scene.index + 1}/${scenes.length}: ${scene.path}`);
          const handle = await openScene(session, `${server.url}/${rel}`, { scale: config.scale });
          const video = await encodeScene(handle, {
            fps: config.fps,
            codec: config.codec === 'hevc' ? 'hevc' : 'h264',
            bitrate: config.bitrate
          });
          const part = join(workDir, `scene-${scene.index + 1}.mp4`);
          await muxEncoded(video, [], part);
          return { part, width: video.width, height: video.height };
        } finally {
          await session.close();
        }
      });
    } finally {
      await server.close();
    }

    const first = rendered[0];
    for (const [index, scene] of rendered.entries()) {
      if (scene.width !== first.width || scene.height !== first.height) {
        throw new Error(
          `All scenes must have the same width and height: scene 1 is ${first.width}x${first.height}, scene ${index + 1} is ${scene.width}x${scene.height}`
        );
      }
    }

    const parts = rendered.map((scene) => scene.part);
    if (parts.length === 1) {
      await muxVideoWithAudio(parts[0], audio, out);
    } else {
      const joined = join(workDir, 'joined.mp4');
      await concatParts(parts, joined);
      await muxVideoWithAudio(joined, audio, out);
    }
    io.out(`Wrote ${out}`);
    return out;
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
