import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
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

export async function importCommand(args: ImportArgs, io: CliIO): Promise<ImportReport> {
  let projectPath = projectFile(args.source);
  let projectDir = dirname(projectPath);
  const project = loadProject(projectPath);

  if (args.dest) {
    const dest = resolve(args.dest);
    if (dest !== projectDir) {
      mkdirSync(dest, { recursive: true });
      for (const entry of readdirSync(projectDir)) {
        if (SKIP.has(entry)) continue;
        cpSync(join(projectDir, entry), join(dest, entry), { recursive: true });
      }
      projectPath = join(dest, 'project.json');
      projectDir = dest;
    }
  }

  const errors: string[] = [];
  const scenes = project.scenes.map((path) => {
    const exists = existsSync(join(projectDir, path));
    if (!exists) errors.push(`scene not found: ${path}`);
    return {
      path,
      kind: (path.endsWith('.model.json') ? 'model' : 'freeform') as 'model' | 'freeform',
      exists
    };
  });
  const audio = project.audio.map((track) => {
    const exists = existsSync(join(projectDir, track.file));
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
