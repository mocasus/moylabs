import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { resolveAudio, resolveConfig, resolveScenes, loadProject, type Codec } from '@moylabs/core';
import { writeModelPage } from '@moylabs/sdk';
import {
  startStaticServer,
  launchChrome,
  openScene,
  encodeScene,
  muxEncoded,
  muxVideoWithAudio,
  concatParts,
  captureProres,
  mapConcurrent,
  sceneKey,
  readManifest,
  mergeManifest,
  cachePartPath,
  storePart,
  isUsable,
  type CacheEntry
} from '@moylabs/engine';
import type { CliIO } from '../cli';

export interface RenderArgs {
  project: string;
  out?: string;
  scale?: number;
  codec?: Codec | 'auto';
  bitrate?: number;
  parallel?: number;
  only?: number[];
  chromePath?: string;
}

export interface RenderResult {
  out: string;
  rendered: number[];
  reused: number[];
}

export async function renderCommand(args: RenderArgs, io: CliIO): Promise<RenderResult> {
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
    parallel: args.parallel,
    only: args.only
  });
  if (config.codec === 'prores4444') {
    const out = args.out ? resolve(args.out) : join(projectDir, 'out', 'video.mov');
    mkdirSync(dirname(out), { recursive: true });
    const proresDir = mkdtempSync(join(tmpdir(), 'moylabs-prores-'));
    let proresServer: Awaited<ReturnType<typeof startStaticServer>> | undefined;
    try {
      proresServer = await startStaticServer(projectDir, { port: 0 });
      const rendered = await mapConcurrent(scenes, config.parallel, async (scene) => {
        const session = await launchChrome({ chromePath: args.chromePath });
        try {
          const pagePath =
            scene.kind === 'model' ? writeModelPage(projectDir, scene.path, scene.index) : scene.path;
          const rel = relative(projectDir, pagePath).split(/[\\/]/).map(encodeURIComponent).join('/');
          io.out(`Scene ${scene.index + 1}/${scenes.length}: ${scene.path}`);
          const handle = await openScene(session, `${proresServer!.url}/${rel}`, { scale: config.scale });
          const frames = Math.max(1, Math.round(handle.total * config.fps));
          const dir = join(proresDir, `scene-${scene.index}`);
          mkdirSync(dir, { recursive: true });
          const part = await captureProres(handle, { fps: config.fps, frames, dir });
          return { index: scene.index, ...part };
        } finally {
          await session.close();
        }
      });

      const ordered = [...rendered].sort((a, b) => a.index - b.index);
      const first = ordered[0];
      for (const item of ordered) {
        if (item.width !== first.width || item.height !== first.height) {
          throw new Error(
            `All scenes must have the same width and height: scene 1 is ${first.width}x${first.height}, scene ${item.index + 1} is ${item.width}x${item.height}`
          );
        }
      }

      const parts = ordered.map((item) => item.path);
      if (parts.length === 1) {
        await muxVideoWithAudio(parts[0], audio, out);
      } else {
        const joined = join(proresDir, 'joined.mov');
        await concatParts(parts, joined);
        await muxVideoWithAudio(joined, audio, out);
      }
      io.out(`Wrote ${out}`);
      return { out, rendered: scenes.map((scene) => scene.index + 1), reused: [] };
    } finally {
      await proresServer?.close();
      rmSync(proresDir, { recursive: true, force: true });
    }
  }

  const out = args.out ? resolve(args.out) : join(projectDir, 'out', 'video.mp4');
  mkdirSync(dirname(out), { recursive: true });

  const manifest = readManifest(projectDir);
  const jobs = scenes.map((scene) => {
    const key = sceneKey(scene.path, {
      fps: config.fps,
      scale: config.scale,
      codec: config.codec,
      bitrate: config.bitrate
    });
    const cached = manifest[key] && isUsable(projectDir, manifest[key]) ? manifest[key] : undefined;
    const selected = config.only ? config.only.includes(scene.index + 1) : false;
    return { scene, key, cached, render: selected || !cached };
  });
  const toRender = jobs.filter((job) => job.render);
  const toReuse = jobs.filter((job) => !job.render);
  const parts = new Array<{ part: string; width: number; height: number }>(scenes.length);

  const workDir = mkdtempSync(join(tmpdir(), 'moylabs-render-'));
  let server: Awaited<ReturnType<typeof startStaticServer>> | undefined;
  try {
    for (const job of toReuse) {
      const cached = job.cached!;
      parts[job.scene.index] = {
        part: cachePartPath(projectDir, cached.key),
        width: cached.width,
        height: cached.height
      };
      io.out(`Scene ${job.scene.index + 1}/${scenes.length}: reused`);
    }

    if (toRender.length > 0) {
      server = await startStaticServer(projectDir, { port: 0 });
      const rendered = await mapConcurrent(toRender, config.parallel, async (job) => {
        const session = await launchChrome({ chromePath: args.chromePath });
        try {
          const pagePath =
            job.scene.kind === 'model'
              ? writeModelPage(projectDir, job.scene.path, job.scene.index)
              : job.scene.path;
          const rel = relative(projectDir, pagePath).split(/[\\/]/).map(encodeURIComponent).join('/');
          io.out(`Scene ${job.scene.index + 1}/${scenes.length}: ${job.scene.path}`);
          const handle = await openScene(session, `${server!.url}/${rel}`, { scale: config.scale });
          const video = await encodeScene(handle, {
            fps: config.fps,
            codec: config.codec === 'hevc' ? 'hevc' : 'h264',
            bitrate: config.bitrate
          });
          const part = join(workDir, `scene-${job.scene.index + 1}.mp4`);
          await muxEncoded(video, [], part);
          return { index: job.scene.index, key: job.key, part, width: video.width, height: video.height };
        } finally {
          await session.close();
        }
      });

      const entries: Record<string, CacheEntry> = {};
      for (const item of rendered) {
        storePart(item.part, projectDir, item.key);
        entries[item.key] = {
          key: item.key,
          width: item.width,
          height: item.height,
          fps: config.fps,
          codec: config.codec
        };
        parts[item.index] = { part: cachePartPath(projectDir, item.key), width: item.width, height: item.height };
      }
      mergeManifest(projectDir, entries);
    }

    const first = parts[0];
    for (const [index, part] of parts.entries()) {
      if (part.width !== first.width || part.height !== first.height) {
        throw new Error(
          `All scenes must have the same width and height: scene 1 is ${first.width}x${first.height}, scene ${index + 1} is ${part.width}x${part.height}`
        );
      }
    }

    const partPaths = parts.map((part) => part.part);
    if (partPaths.length === 1) {
      await muxVideoWithAudio(partPaths[0], audio, out);
    } else {
      const joined = join(workDir, 'joined.mp4');
      await concatParts(partPaths, joined);
      await muxVideoWithAudio(joined, audio, out);
    }
    io.out(`Wrote ${out}`);
    return {
      out,
      rendered: toRender.map((job) => job.scene.index + 1),
      reused: toReuse.map((job) => job.scene.index + 1)
    };
  } finally {
    await server?.close();
    rmSync(workDir, { recursive: true, force: true });
  }
}
