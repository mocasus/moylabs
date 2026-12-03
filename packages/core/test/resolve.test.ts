import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { resolveScenes, resolveAudio } from '../src/resolve';
import { parseProject } from '../src/project';
import { SceneNotFoundError, MissingAssetError } from '../src/errors';

function repo(files: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-'));
  for (const f of files) writeFileSync(join(dir, f), 'x');
  return dir;
}

describe('resolveScenes', () => {
  it('classifies html as freeform and .model.json as model', () => {
    const dir = repo(['a.html', 'b.model.json']);
    const p = parseProject({ fps: 30, scenes: ['a.html', 'b.model.json'] });
    const out = resolveScenes(p, dir);
    expect(out.map((s) => s.kind)).toEqual(['freeform', 'model']);
    expect(out[0]).toEqual({ index: 0, path: join(dir, 'a.html'), kind: 'freeform' });
  });

  it('throws SceneNotFoundError with the resolved path', () => {
    const dir = repo([]);
    const p = parseProject({ fps: 30, scenes: ['missing.html'] });
    expect(() => resolveScenes(p, dir)).toThrow(SceneNotFoundError);
    expect(() => resolveScenes(p, dir)).toThrow(join(dir, 'missing.html'));
  });
});

describe('resolveAudio', () => {
  it('resolves files and keeps timing', () => {
    const dir = repo(['m.wav']);
    const p = parseProject({ fps: 30, scenes: ['a.html'], audio: [{ file: 'm.wav', start: 2, volume: 0.5 }] });
    expect(resolveAudio(p, dir)).toEqual([{ file: join(dir, 'm.wav'), start: 2, volume: 0.5 }]);
  });

  it('throws MissingAssetError naming the resolved path', () => {
    const dir = repo([]);
    const p = parseProject({ fps: 30, scenes: ['a.html'], audio: [{ file: 'nope.wav' }] });
    expect(() => resolveAudio(p, dir)).toThrow(MissingAssetError);
    expect(() => resolveAudio(p, dir)).toThrow(join(dir, 'nope.wav'));
  });
});
