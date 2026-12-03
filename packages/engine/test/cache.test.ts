import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { cachePartPath, isUsable, mergeManifest, readManifest, sceneKey, storePart } from '../src/cache';

function project() {
  return mkdtempSync(join(tmpdir(), 'moylabs-cache-'));
}

describe('sceneKey', () => {
  it('is stable for the same file and config', () => {
    const dir = project();
    const file = join(dir, 'scene.html');
    writeFileSync(file, 'a');
    const config = { fps: 30, scale: 1, codec: 'h264' };
    expect(sceneKey(file, config)).toBe(sceneKey(file, config));
  });

  it('changes when the scene file changes', () => {
    const dir = project();
    const file = join(dir, 'scene.html');
    const config = { fps: 30, scale: 1, codec: 'h264' };
    writeFileSync(file, 'a');
    const first = sceneKey(file, config);
    writeFileSync(file, 'b');
    expect(sceneKey(file, config)).not.toBe(first);
  });

  it('changes when the render config changes', () => {
    const dir = project();
    const file = join(dir, 'scene.html');
    writeFileSync(file, 'a');
    expect(sceneKey(file, { fps: 30, scale: 1, codec: 'h264' })).not.toBe(
      sceneKey(file, { fps: 30, scale: 1, codec: 'hevc' })
    );
  });
});

describe('manifest', () => {
  it('returns an empty manifest when missing or invalid', () => {
    const dir = project();
    expect(readManifest(dir)).toEqual({});
    const manifest = join(dir, '.moylabs', 'cache', 'manifest.json');
    mkdirSync(dirname(manifest), { recursive: true });
    writeFileSync(manifest, 'not json');
    expect(readManifest(dir)).toEqual({});
  });

  it('merges entries and keeps existing ones', () => {
    const dir = project();
    mergeManifest(dir, { a: { key: 'a', width: 320, height: 180, fps: 30, codec: 'h264' } });
    mergeManifest(dir, { b: { key: 'b', width: 320, height: 180, fps: 30, codec: 'h264' } });
    expect(Object.keys(readManifest(dir)).sort()).toEqual(['a', 'b']);
    expect(existsSync(join(dir, '.moylabs', 'cache', 'manifest.json'))).toBe(true);
  });
});

describe('isUsable', () => {
  it('is false when the part file is missing or empty', () => {
    const dir = project();
    const entry = { key: 'k', width: 320, height: 180, fps: 30, codec: 'h264' };
    expect(isUsable(dir, entry)).toBe(false);
    const part = cachePartPath(dir, 'k');
    mkdirSync(dirname(part), { recursive: true });
    writeFileSync(part, '');
    expect(isUsable(dir, entry)).toBe(false);
    writeFileSync(part, 'data');
    expect(isUsable(dir, entry)).toBe(true);
  });
});

describe('storePart', () => {
  it('copies a part into the cache', () => {
    const dir = project();
    const source = join(dir, 'source.mp4');
    writeFileSync(source, 'video');
    storePart(source, dir, 'k');
    expect(isUsable(dir, { key: 'k', width: 320, height: 180, fps: 30, codec: 'h264' })).toBe(true);
  });
});
