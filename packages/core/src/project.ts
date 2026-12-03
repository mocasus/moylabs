import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { ProjectValidationError } from './errors';

export const AudioTrackSchema = z.object({
  file: z.string().min(1),
  start: z.number().min(0).default(0),
  volume: z.number().min(0).max(1).default(1)
});

export const ProjectSchema = z.object({
  fps: z.number().int().positive(),
  scenes: z.array(z.string().min(1)).min(1),
  audio: z.array(AudioTrackSchema).default([]),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  qp: z.number().int().min(0).max(51).optional(),
  codec: z.enum(['auto', 'h264', 'hevc', 'prores4444']).optional()
});

export type AudioTrack = z.infer<typeof AudioTrackSchema>;
export type Project = z.infer<typeof ProjectSchema>;

export function parseProject(input: unknown): Project {
  const result = ProjectSchema.safeParse(input);
  if (!result.success) {
    throw new ProjectValidationError(
      result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
    );
  }
  return result.data;
}

export function loadProject(filePath: string): Project {
  return parseProject(JSON.parse(readFileSync(filePath, 'utf8')));
}
