import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';

export const MarkSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['point', 'box', 'pencil', 'range']),
  x: z.number(),
  y: z.number(),
  w: z.number().optional(),
  h: z.number().optional(),
  points: z.array(z.tuple([z.number(), z.number()])).optional(),
  endTime: z.number().min(0).optional(),
  note: z.string().default(''),
  frame: z.number().int().min(0),
  time: z.number().min(0)
});

export const SceneSelectionSchema = z.object({
  frame: z.number().int().min(0).default(0),
  time: z.number().min(0).default(0),
  marks: z.array(MarkSchema).default([])
});

export const SelectionSchema = z.object({
  project: z.string().default('project.json'),
  scene: z.string().min(1),
  frame: z.number().int().min(0).default(0),
  time: z.number().min(0).default(0),
  marks: z.array(MarkSchema).default([])
});

export const SelectionFileSchema = z.object({
  version: z.literal(2).default(2),
  project: z.string().default('project.json'),
  scenes: z.record(z.string(), SceneSelectionSchema).default({})
});

export type Mark = z.infer<typeof MarkSchema>;
export type SceneSelection = z.infer<typeof SceneSelectionSchema>;
export type Selection = z.infer<typeof SelectionSchema>;
export type SelectionFile = z.infer<typeof SelectionFileSchema>;

export function parseSelection(input: unknown): Selection {
  return SelectionSchema.parse(input);
}

export function emptySelectionFile(): SelectionFile {
  return { version: 2, project: 'project.json', scenes: {} };
}

export function parseSelectionFile(input: unknown): SelectionFile {
  if (input && typeof input === 'object' && 'scenes' in input) {
    return SelectionFileSchema.parse(input);
  }
  const legacy = parseSelection(input);
  return {
    version: 2,
    project: legacy.project,
    scenes: {
      [legacy.scene]: { frame: legacy.frame, time: legacy.time, marks: legacy.marks }
    }
  };
}

export function selectionFor(file: SelectionFile, scene: string): SceneSelection | undefined {
  return file.scenes[scene];
}

export function setSceneSelection(file: SelectionFile, scene: string, selection: SceneSelection): SelectionFile {
  return {
    ...file,
    scenes: {
      ...file.scenes,
      [scene]: selection
    }
  };
}

export function selectionPath(projectDir: string): string {
  return join(projectDir, 'selection.json');
}

export function readSelection(projectDir: string): SelectionFile | null {
  try {
    return parseSelectionFile(JSON.parse(readFileSync(selectionPath(projectDir), 'utf8')));
  } catch {
    return null;
  }
}

export function writeSelection(projectDir: string, selection: SelectionFile): void {
  const target = selectionPath(projectDir);
  mkdirSync(dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(selection, null, 2));
  renameSync(tmp, target);
}
