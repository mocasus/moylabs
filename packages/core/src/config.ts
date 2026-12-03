import { availableParallelism } from 'node:os';
import type { Project } from './project';

export type Codec = 'h264' | 'hevc' | 'prores4444';

export interface RenderOverrides {
  fps?: number;
  scale?: number;
  codec?: Codec | 'auto';
  bitrate?: number;
  parallel?: number;
  only?: number[];
}

export interface RenderConfig {
  fps: number;
  scale: number;
  codec: Codec;
  bitrate?: number;
  parallel: number;
  only?: number[];
}

export function resolveConfig(
  project: Project,
  overrides: RenderOverrides,
  cpuCount = availableParallelism()
): RenderConfig {
  const chosen = overrides.codec ?? project.codec ?? 'h264';
  const codec: Codec = chosen === 'auto' ? 'h264' : chosen;
  const only = overrides.only
    ? [...new Set(overrides.only.filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b)
    : undefined;
  return {
    fps: overrides.fps ?? project.fps,
    scale: overrides.scale ?? 2,
    codec,
    bitrate: overrides.bitrate,
    parallel: Math.max(1, overrides.parallel ?? Math.min(3, cpuCount)),
    ...(only ? { only } : {})
  };
}
