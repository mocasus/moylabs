import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { runCli } from '../src/cli';

const root = resolve(import.meta.dirname, '../../..');
const io = () => {
  const out: string[] = [];
  const err: string[] = [];
  return { out: (line: string) => out.push(line), err: (line: string) => err.push(line), lines: out, errors: err };
};

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-dialogue-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(
    join(dir, 'project.json'),
    JSON.stringify({
      fps: 30,
      scenes: ['scenes/a.model.json', 'scenes/b.model.json'],
      audio: [{ file: 'audio/music.mp3', start: 0, volume: 0.2 }]
    })
  );
  for (const name of ['a', 'b']) {
    writeFileSync(
      join(dir, 'scenes', `${name}.model.json`),
      JSON.stringify({
        version: 1,
        canvas: { width: 320, height: 180 },
        duration: 1,
        layers: [{ id: 'title', type: 'text', x: 20, y: 90, text: name, font: '20px sans-serif' }]
      })
    );
  }
  writeFileSync(
    join(dir, 'storyboard.json'),
    JSON.stringify({
      scenes: [
        { id: '01-hook', lines: [{ speaker: 'Narrator', text: 'one' }] },
        { id: '02-outro', lines: [{ speaker: 'Narrator', text: 'two' }] }
      ]
    })
  );
  writeFileSync(
    join(dir, 'timing.srt'),
    '1\n00:00:00,000 --> 00:00:00,200\none\n\n2\n00:00:00,200 --> 00:00:00,500\ntwo\n'
  );
  return dir;
}

describe('dialogue commands', () => {
  it('imports one file, builds a timeline, applies durations, and checks drift', async () => {
    const dir = project();
    const audio = join(root, 'example', 'audio', 'click.wav');
    const log = io();

    expect(await runCli(['dialogue', 'import', dir, '--audio', audio, '--timing', join(dir, 'timing.srt')], log)).toBe(0);
    const dialogue = JSON.parse(readFileSync(join(dir, '.moylabs', 'dialogue.json'), 'utf8'));
    expect(dialogue.audio).toBe('audio/click.wav');
    expect(dialogue.lines).toHaveLength(2);
    expect(existsSync(join(dir, 'audio', 'click.wav'))).toBe(true);

    expect(await runCli(['dialogue', 'sync', dir, '--apply'], log)).toBe(0);
    const projectJson = JSON.parse(readFileSync(join(dir, 'project.json'), 'utf8'));
    expect(projectJson.audio[0]).toEqual({ file: 'audio/click.wav', start: 0, volume: 1 });
    expect(projectJson.audio.some((track: { file: string }) => track.file === 'audio/music.mp3')).toBe(true);

    const first = JSON.parse(readFileSync(join(dir, 'scenes', 'a.model.json'), 'utf8'));
    const second = JSON.parse(readFileSync(join(dir, 'scenes', 'b.model.json'), 'utf8'));
    expect(first.duration).toBeCloseTo(0.5, 2);
    expect(second.duration).toBeGreaterThan(0);

    expect(await runCli(['dialogue', 'check', dir], log)).toBe(0);

    first.duration = 1;
    writeFileSync(join(dir, 'scenes', 'a.model.json'), JSON.stringify(first));
    expect(await runCli(['dialogue', 'check', dir], log)).toBe(1);
  }, 60000);

  it('rejects a full audio file without timing and an SRT mismatch', async () => {
    const dir = project();
    const audio = join(root, 'example', 'audio', 'click.wav');
    const log = io();
    expect(await runCli(['dialogue', 'import', dir, '--audio', audio], log)).toBe(1);
    expect(existsSync(join(dir, '.moylabs', 'dialogue.json'))).toBe(false);

    writeFileSync(join(dir, 'timing.srt'), '1\n00:00:00,000 --> 00:00:00,200\none\n');
    expect(
      await runCli(['dialogue', 'import', dir, '--audio', audio, '--timing', join(dir, 'timing.srt')], log)
    ).toBe(1);
    expect(log.errors.join('\n')).toContain('SRT has 1 cues but storyboard has 2 lines');
  }, 60000);
});
