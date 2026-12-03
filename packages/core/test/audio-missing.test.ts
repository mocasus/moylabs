import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadProject } from '../src/project';
import { resolveAudio } from '../src/resolve';
import { MissingAssetError } from '../src/errors';

describe('missing audio', () => {
  it('names the resolved audio path from a loaded project', () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-a-'));
    mkdirSync(join(dir, 'scenes'));
    writeFileSync(join(dir, 'scenes', 'a.html'), 'x');
    writeFileSync(
      join(dir, 'project.json'),
      JSON.stringify({ fps: 30, scenes: ['scenes/a.html'], audio: [{ file: 'nope.wav' }] })
    );
    const project = loadProject(join(dir, 'project.json'));
    expect(() => resolveAudio(project, dir)).toThrow(MissingAssetError);
    expect(() => resolveAudio(project, dir)).toThrow(join(dir, 'nope.wav'));
  });
});
