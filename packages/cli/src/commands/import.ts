import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { loadProject } from '@moylabs/core';
import type { CliIO } from '../cli';

export interface ImportArgs {
  source: string;
  dest?: string;
}

export interface ImportReport {
  project: string;
  fps: number;
  scenes: { path: string; kind: 'model' | 'freeform'; exists: boolean }[];
  audio: { file: string; exists: boolean }[];
  compatible: boolean;
  errors: string[];
}

const SKIP = new Set(['.moylabs', 'out', 'selection', 'selection.json']);

function projectFile(source: string): string {
  const target = resolve(source);
  return statSync(target).isDirectory() ? join(target, 'project.json') : target;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function importCommand(args: ImportArgs, io: CliIO): Promise<ImportReport> {
  const fail = (message: string, project = resolve(args.source)): ImportReport => {
    io.err(message);
    return { project, fps: 0, scenes: [], audio: [], compatible: false, errors: [message] };
  };

  let projectPath: string;
  try {
    projectPath = projectFile(args.source);
  } catch (error) {
    return fail(`Cannot find project: ${describe(error)}`);
  }

  let project;
  try {
    project = loadProject(projectPath);
  } catch (error) {
    return fail(`Invalid project: ${describe(error)}`, projectPath);
  }

  const sourceDir = dirname(projectPath);
  let projectDir = sourceDir;

  if (args.dest) {
    const dest = resolve(args.dest);
    const rel = relative(sourceDir, dest);
    if (rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))) {
      return fail(`Destination must be outside the source project: ${dest}`, projectPath);
    }
    const entries = readdirSync(sourceDir);
    mkdirSync(dest, { recursive: true });
    for (const entry of entries) {
      if (SKIP.has(entry)) continue;
      cpSync(join(sourceDir, entry), join(dest, entry), { recursive: true });
    }
    projectPath = join(dest, 'project.json');
    projectDir = dest;
  }

  const errors: string[] = [];
  const scenes = project.scenes.map((path) => {
    const exists = existsSync(resolve(projectDir, path));
    if (!exists) errors.push(`scene not found: ${path}`);
    return {
      path,
      kind: (path.endsWith('.model.json') ? 'model' : 'freeform') as 'model' | 'freeform',
      exists
    };
  });
  const audio = project.audio.map((track) => {
    const exists = existsSync(resolve(projectDir, track.file));
    if (!exists) errors.push(`audio not found: ${track.file}`);
    return { file: track.file, exists };
  });

  const compatible = errors.length === 0;
  io.out(`Imported ${projectPath}`);
  io.out(`${project.fps} fps, ${scenes.length} scene(s), ${audio.length} audio track(s)`);
  for (const scene of scenes) io.out(`  ${scene.exists ? 'ok' : 'missing'}  ${scene.path} (${scene.kind})`);
  for (const error of errors) io.err(error);
  io.out(compatible ? 'Compatible: renders unchanged.' : 'Incompatible: fix the missing files above.');

  return { project: projectPath, fps: project.fps, scenes, audio, compatible, errors };
}
