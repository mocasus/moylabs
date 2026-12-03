import type { Cue } from '@moylabs/sdk';

export interface StoryboardLine {
  speaker?: string;
  text: string;
}

export interface StoryboardScene {
  id: string;
  path?: string;
  duration?: number;
  lines?: StoryboardLine[];
}

export interface Storyboard {
  version?: number;
  scenes: StoryboardScene[];
}

export interface FlatLine {
  index: number;
  sceneIndex: number;
  sceneId: string;
  scenePath?: string;
  speaker?: string;
  text: string;
}

export interface DialogueLine {
  index: number;
  sceneId: string;
  sceneIndex: number;
  text: string;
  start: number;
  end: number;
}

export interface DialogueFile {
  version: 1;
  audio: string;
  duration: number;
  source: string;
  lines: DialogueLine[];
}

export interface TimelineScene {
  id: string;
  path: string;
  start: number;
  end: number;
  duration: number;
}

export interface TimelineFile {
  version: 1;
  audio: string;
  scenes: TimelineScene[];
}

export function parseStoryboard(input: unknown): Storyboard {
  if (!input || typeof input !== 'object') throw new Error('storyboard must be an object');
  const scenes = (input as { scenes?: unknown }).scenes;
  if (!Array.isArray(scenes) || scenes.length === 0) throw new Error('storyboard.scenes must be a non-empty array');
  return {
    version: typeof (input as { version?: unknown }).version === 'number' ? (input as { version: number }).version : undefined,
    scenes: scenes.map((raw, index) => {
      if (!raw || typeof raw !== 'object') throw new Error(`storyboard.scenes[${index}] must be an object`);
      const scene = raw as Record<string, unknown>;
      if (typeof scene.id !== 'string' || scene.id.length === 0) {
        throw new Error(`storyboard.scenes[${index}].id must be a non-empty string`);
      }
      const lines = scene.lines === undefined ? [] : scene.lines;
      if (!Array.isArray(lines)) throw new Error(`storyboard.scenes[${index}].lines must be an array`);
      return {
        id: scene.id,
        path: typeof scene.path === 'string' ? scene.path : undefined,
        duration: typeof scene.duration === 'number' ? scene.duration : undefined,
        lines: lines.map((line, lineIndex) => {
          if (!line || typeof line !== 'object') {
            throw new Error(`storyboard.scenes[${index}].lines[${lineIndex}] must be an object`);
          }
          const value = line as Record<string, unknown>;
          if (typeof value.text !== 'string' || value.text.trim() === '') {
            throw new Error(`storyboard.scenes[${index}].lines[${lineIndex}].text must be a non-empty string`);
          }
          return {
            speaker: typeof value.speaker === 'string' ? value.speaker : undefined,
            text: value.text
          };
        })
      };
    })
  };
}

export function flattenStoryboard(storyboard: Storyboard): FlatLine[] {
  const lines: FlatLine[] = [];
  storyboard.scenes.forEach((scene, sceneIndex) => {
    for (const line of scene.lines ?? []) {
      lines.push({
        index: lines.length,
        sceneIndex,
        sceneId: scene.id,
        scenePath: scene.path,
        speaker: line.speaker,
        text: line.text
      });
    }
  });
  return lines;
}

export function linesFromSrt(cues: Cue[], flat: FlatLine[]): DialogueLine[] {
  if (cues.length !== flat.length) {
    throw new Error(`SRT has ${cues.length} cues but storyboard has ${flat.length} lines`);
  }
  return flat.map((line, index) => ({
    index: line.index,
    sceneId: line.sceneId,
    sceneIndex: line.sceneIndex,
    text: line.text,
    start: cues[index].start,
    end: cues[index].end
  }));
}

export function linesFromTiming(input: unknown, flat: FlatLine[]): DialogueLine[] {
  if (!input || typeof input !== 'object') throw new Error('timing must be an object');
  const source = input as Record<string, unknown>;

  const timingLines = source.lines;
  if (Array.isArray(timingLines)) {
    if (timingLines.length !== flat.length) {
      throw new Error(`timing has ${timingLines.length} lines but storyboard has ${flat.length} lines`);
    }
    return flat.map((line, index) => {
      const raw = timingLines[index];
      if (!raw || typeof raw !== 'object') throw new Error(`timing.lines[${index}] must be an object`);
      return timingLine(raw as Record<string, unknown>, line, index);
    });
  }

  const segments = source.voice_segments;
  if (Array.isArray(segments)) {
    const grouped = new Map<number, { start: number; end: number }>();
    for (const raw of segments) {
      if (!raw || typeof raw !== 'object') continue;
      const segment = raw as Record<string, unknown>;
      const index = segment.dialogue_input_index;
      const start = segment.start_time_seconds;
      const end = segment.end_time_seconds;
      if (typeof index !== 'number' || typeof start !== 'number' || typeof end !== 'number') continue;
      const current = grouped.get(index);
      grouped.set(index, {
        start: current === undefined ? start : Math.min(current.start, start),
        end: current === undefined ? end : Math.max(current.end, end)
      });
    }
    return flat.map((line) => {
      const value = grouped.get(line.index);
      if (!value) throw new Error(`timing has no voice segment for line ${line.index}`);
      return {
        index: line.index,
        sceneId: line.sceneId,
        sceneIndex: line.sceneIndex,
        text: line.text,
        start: value.start,
        end: value.end
      };
    });
  }

  throw new Error('timing must contain a lines array or ElevenLabs voice_segments');
}

function timingLine(raw: Record<string, unknown>, flat: FlatLine, fallbackIndex: number): DialogueLine {
  const index = typeof raw.index === 'number' ? raw.index : fallbackIndex;
  if (index !== flat.index) throw new Error(`timing line ${fallbackIndex} has index ${index}, expected ${flat.index}`);
  if (typeof raw.start !== 'number' || typeof raw.end !== 'number' || raw.end < raw.start) {
    throw new Error(`timing line ${index} needs start <= end`);
  }
  return {
    index: flat.index,
    sceneId: flat.sceneId,
    sceneIndex: flat.sceneIndex,
    text: flat.text,
    start: raw.start,
    end: raw.end
  };
}

export function buildTimeline(
  storyboard: Storyboard,
  dialogue: DialogueFile,
  projectScenes: string[],
  padding = 0.3
): TimelineFile {
  const byScene = new Map<number, DialogueLine[]>();
  for (const line of dialogue.lines) {
    const list = byScene.get(line.sceneIndex) ?? [];
    list.push(line);
    byScene.set(line.sceneIndex, list);
  }

  const scenes: TimelineScene[] = [];
  let cursor = 0;
  storyboard.scenes.forEach((scene, index) => {
    const path = scene.path ?? projectScenes[index];
    if (!path) throw new Error(`storyboard.scenes[${index}] has no project scene path`);
    const lines = byScene.get(index) ?? [];
    let end: number;
    if (lines.length > 0) {
      const contentEnd = Math.max(...lines.map((line) => line.end));
      end = Math.max(cursor + 0.1, contentEnd + padding);
    } else {
      end = cursor + Math.max(0.1, scene.duration ?? 1);
    }
    scenes.push({ id: scene.id, path, start: round(cursor), end: round(end), duration: round(end - cursor) });
    cursor = end;
  });

  if (dialogue.duration > cursor && scenes.length > 0) {
    const last = scenes[scenes.length - 1];
    last.end = round(dialogue.duration);
    last.duration = round(last.end - last.start);
  }

  return { version: 1, audio: dialogue.audio, scenes };
}

export function timelineForPath(timeline: TimelineFile | null, path: string): TimelineScene | undefined {
  return timeline?.scenes.find((scene) => scene.path === path);
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
