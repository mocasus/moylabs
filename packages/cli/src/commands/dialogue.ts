import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { loadProject } from '@moylabs/core';
import { parseSrt } from '@moylabs/sdk';
import type { CliIO } from '../cli';
import {
  buildTimeline,
  flattenStoryboard,
  linesFromSrt,
  linesFromTiming,
  parseStoryboard,
  type DialogueFile,
  type TimelineFile
} from '../dialogue';

export interface DialogueImportArgs {
  project: string;
  audio: string;
  timing?: string;
  storyboard?: string;
}

export interface DialogueSyncArgs {
  project: string;
  storyboard?: string;
  apply?: boolean;
  padding?: number;
}

export interface DialogueCheckResult {
  ok: boolean;
  issues: string[];
}

function projectDirOf(project: string): string {
  const target = resolve(project);
  return statSync(target).isDirectory() ? target : dirname(target);
}

function storyboardPath(dir: string, value?: string): string {
  return value ? resolve(value) : join(dir, 'storyboard.json');
}

function readStoryboard(dir: string, value?: string) {
  const file = storyboardPath(dir, value);
  if (!existsSync(file)) throw new Error(`storyboard not found: ${file}`);
  return parseStoryboard(JSON.parse(readFileSync(file, 'utf8')));
}

function readDialogue(dir: string): DialogueFile {
  const file = join(dir, '.moylabs', 'dialogue.json');
  if (!existsSync(file)) throw new Error('no dialogue.json; run dialogue import first');
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as DialogueFile;
  if (parsed.version !== 1 || !Array.isArray(parsed.lines)) throw new Error(`invalid dialogue file: ${file}`);
  return parsed;
}

function writeJson(file: string, value: unknown): void {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2));
  renameSync(tmp, file);
}

function probeDuration(file: string): Promise<number> {
  return new Promise((done, fail) => {
    const child = spawn('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=nw=1:nk=1',
      file
    ]);
    let out = '';
    child.stdout.on('data', (chunk) => {
      out += String(chunk);
    });
    child.on('error', (error) => fail(new Error(`ffprobe failed: ${error.message}`)));
    child.on('close', (code) => {
      if (code !== 0) {
        fail(new Error(`ffprobe exited ${code}`));
        return;
      }
      const duration = Number(out.trim());
      if (!Number.isFinite(duration) || duration <= 0) fail(new Error(`ffprobe returned no duration for ${file}`));
      else done(duration);
    });
  });
}

export async function dialogueImport(args: DialogueImportArgs, io: CliIO): Promise<DialogueFile> {
  if (!args.timing) {
    throw new Error('a full audio file needs --timing <srt|json>; export timing from ElevenLabs or use per-scene files');
  }
  const dir = projectDirOf(args.project);
  const storyboard = readStoryboard(dir, args.storyboard);
  const flat = flattenStoryboard(storyboard);

  const source = resolve(args.audio);
  if (!existsSync(source)) throw new Error(`audio not found: ${source}`);
  const audioDir = join(dir, 'audio');
  mkdirSync(audioDir, { recursive: true });
  const target = join(audioDir, basename(source));
  if (resolve(target) !== source) copyFileSync(source, target);
  const audio = relative(dir, target).split('\\').join('/');

  const timingFile = resolve(args.timing);
  if (!existsSync(timingFile)) throw new Error(`timing not found: ${timingFile}`);
  const raw = readFileSync(timingFile, 'utf8');
  const lines =
    extname(timingFile).toLowerCase() === '.srt'
      ? linesFromSrt(parseSrt(raw), flat)
      : linesFromTiming(JSON.parse(raw), flat);

  const duration = await probeDuration(target);
  const dialogue: DialogueFile = {
    version: 1,
    audio,
    duration,
    source: extname(timingFile).toLowerCase() === '.srt' ? 'srt' : 'elevenlabs-import',
    lines
  };
  writeJson(join(dir, '.moylabs', 'dialogue.json'), dialogue);
  io.out(`Imported ${audio} (${duration.toFixed(2)}s, ${lines.length} lines)`);
  io.out(JSON.stringify({ audio, duration, lines: lines.length, source: dialogue.source }));
  return dialogue;
}

export async function dialogueSync(args: DialogueSyncArgs, io: CliIO): Promise<TimelineFile> {
  const dir = projectDirOf(args.project);
  const project = loadProject(join(dir, 'project.json'));
  const storyboard = readStoryboard(dir, args.storyboard);
  const dialogue = readDialogue(dir);

  if (storyboard.scenes.length !== project.scenes.length) {
    throw new Error(
      `storyboard has ${storyboard.scenes.length} scenes but project has ${project.scenes.length}`
    );
  }

  const timeline = buildTimeline(storyboard, dialogue, project.scenes, args.padding ?? 0.3);
  writeJson(join(dir, '.moylabs', 'timeline.json'), timeline);

  if (args.apply) {
    for (const scene of timeline.scenes) {
      if (!scene.path.endsWith('.model.json')) {
        io.err(`Skipped non-model scene ${scene.path}; set its TOTAL to ${scene.duration}s manually`);
        continue;
      }
      const file = isAbsolute(scene.path) ? scene.path : join(dir, scene.path);
      const model = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
      model.duration = scene.duration;
      writeJson(file, model);
    }

    const projectPath = join(dir, 'project.json');
    const raw = JSON.parse(readFileSync(projectPath, 'utf8')) as Record<string, unknown>;
    const existing = Array.isArray(raw.audio) ? (raw.audio as { file?: string }[]) : [];
    const music = existing.filter((track) => track.file !== dialogue.audio);
    raw.audio = [{ file: dialogue.audio, start: 0, volume: 1 }, ...music];
    writeJson(projectPath, raw);
  }

  io.out(`Wrote .moylabs/timeline.json (${timeline.scenes.length} scenes)`);
  for (const scene of timeline.scenes) io.out(`${scene.id}: ${scene.start.toFixed(2)}–${scene.end.toFixed(2)}s`);
  return timeline;
}

export function dialogueCheck(args: { project: string; storyboard?: string }): DialogueCheckResult {
  const dir = projectDirOf(args.project);
  const project = loadProject(join(dir, 'project.json'));
  const storyboard = readStoryboard(dir, args.storyboard);
  const dialogue = readDialogue(dir);
  const timelineFile = join(dir, '.moylabs', 'timeline.json');
  const issues: string[] = [];

  if (!existsSync(join(dir, dialogue.audio))) issues.push(`audio missing: ${dialogue.audio}`);
  if (!existsSync(timelineFile)) {
    issues.push('timeline missing; run dialogue sync');
    return { ok: false, issues };
  }
  const timeline = JSON.parse(readFileSync(timelineFile, 'utf8')) as TimelineFile;
  if (timeline.scenes.length !== project.scenes.length || storyboard.scenes.length !== project.scenes.length) {
    issues.push('storyboard, timeline, and project scene counts differ');
  }

  for (const scene of timeline.scenes) {
    if (!scene.path.endsWith('.model.json')) continue;
    const file = isAbsolute(scene.path) ? scene.path : join(dir, scene.path);
    if (!existsSync(file)) {
      issues.push(`scene missing: ${scene.path}`);
      continue;
    }
    const model = JSON.parse(readFileSync(file, 'utf8')) as { duration?: number };
    if (typeof model.duration !== 'number' || Math.abs(model.duration - scene.duration) > 0.02) {
      issues.push(`${scene.path}: duration ${model.duration ?? 'missing'} != ${scene.duration}`);
    }
  }

  return { ok: issues.length === 0, issues };
}
