import { mkdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { loadProject, resolveScenes, resolveAudio } from '@moylabs/core';
import {
  startStaticServer,
  launchChrome,
  openScene,
  encodeSceneToH264,
  muxEncoded,
  muxVideoWithAudio,
  concatParts
} from '@moylabs/engine';
import type { CliIO } from '../cli';

export interface RenderArgs {
  project: string;
  out?: string;
  scale?: number;
  chromePath?: string;
}

export async function renderCommand(args: RenderArgs, io: CliIO): Promise<string> {
  const target = resolve(args.project);
  const projectPath = statSync(target).isDirectory() ? join(target, 'project.json') : target;
  const projectDir = dirname(projectPath);
  const project = loadProject(projectPath);
  const scenes = resolveScenes(project, projectDir);
  const audio = resolveAudio(project, projectDir);
  const out = args.out ? resolve(args.out) : join(projectDir, 'out', 'video.mp4');
  mkdirSync(dirname(out), { recursive: true });

  const parts: string[] = [];
  const server = await startStaticServer(projectDir, { port: 0 });
  let session: Awaited<ReturnType<typeof launchChrome>> | undefined;
  try {
    session = await launchChrome({ chromePath: args.chromePath });
    let dimensions: { width: number; height: number } | undefined;
    for (const scene of scenes) {
      const rel = relative(projectDir, scene.path).split(/[\\/]/).map(encodeURIComponent).join('/');
      io.out(`Scene ${scene.index + 1}/${scenes.length}: ${scene.path}`);
      const handle = await openScene(session, `${server.url}/${rel}`, { scale: args.scale });
      if (dimensions && (handle.width !== dimensions.width || handle.height !== dimensions.height)) {
        throw new Error(
          `All scenes must have the same width and height: scene 1 is ${dimensions.width}x${dimensions.height}, scene ${scene.index + 1} is ${handle.width}x${handle.height}`
        );
      }
      dimensions ??= { width: handle.width, height: handle.height };
      const video = await encodeSceneToH264(handle, { fps: project.fps });
      const part = join(projectDir, '.moylabs', 'parts', `scene-${scene.index + 1}.mp4`);
      mkdirSync(dirname(part), { recursive: true });
      await muxEncoded(video, [], part);
      parts.push(part);
    }
  } finally {
    await session?.close();
    await server.close();
  }

  if (parts.length === 1) {
    await muxVideoWithAudio(parts[0], audio, out);
  } else {
    const joined = join(projectDir, '.moylabs', 'joined.mp4');
    mkdirSync(dirname(joined), { recursive: true });
    await concatParts(parts, joined);
    await muxVideoWithAudio(joined, audio, out);
  }
  io.out(`Wrote ${out}`);
  return out;
}
