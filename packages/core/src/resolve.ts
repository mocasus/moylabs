import { existsSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import type { Project } from './project';
import { MissingAssetError, SceneNotFoundError } from './errors';

export type SceneKind = 'freeform' | 'model';
export interface ResolvedScene {
  index: number;
  path: string;
  kind: SceneKind;
}
export interface ResolvedAudio {
  file: string;
  start: number;
  volume: number;
}

const abs = (dir: string, file: string) => (isAbsolute(file) ? file : join(dir, file));

export function resolveScenes(project: Project, projectDir: string): ResolvedScene[] {
  return project.scenes.map((scene, index) => {
    const path = abs(projectDir, scene);
    if (!existsSync(path)) throw new SceneNotFoundError(path);
    return { index, path, kind: scene.endsWith('.model.json') ? 'model' : 'freeform' };
  });
}

export function resolveAudio(project: Project, projectDir: string): ResolvedAudio[] {
  return project.audio.map((track) => {
    const file = abs(projectDir, track.file);
    if (!existsSync(file)) throw new MissingAssetError(file);
    return { file, start: track.start, volume: track.volume };
  });
}
