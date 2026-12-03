import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface CacheEntry {
  key: string;
  width: number;
  height: number;
  fps: number;
  codec: string;
}

export interface KeyConfig {
  fps: number;
  scale: number;
  codec: string;
  bitrate?: number;
}

const cacheDir = (projectDir: string) => join(projectDir, '.moylabs', 'cache');
const manifestPath = (projectDir: string) => join(cacheDir(projectDir), 'manifest.json');

export function sceneKey(scenePath: string, config: KeyConfig): string {
  const hash = createHash('sha256');
  hash.update(readFileSync(scenePath));
  hash.update('\0');
  hash.update(
    JSON.stringify({ fps: config.fps, scale: config.scale, codec: config.codec, bitrate: config.bitrate ?? null })
  );
  return hash.digest('hex');
}

export function readManifest(projectDir: string): Record<string, CacheEntry> {
  try {
    const parsed = JSON.parse(readFileSync(manifestPath(projectDir), 'utf8')) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CacheEntry>) : {};
  } catch {
    return {};
  }
}

export function mergeManifest(projectDir: string, entries: Record<string, CacheEntry>): void {
  const merged = { ...readManifest(projectDir), ...entries };
  mkdirSync(cacheDir(projectDir), { recursive: true });
  const target = manifestPath(projectDir);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(merged, null, 2));
  renameSync(tmp, target);
}

export function cachePartPath(projectDir: string, key: string): string {
  return join(cacheDir(projectDir), `${key}.mp4`);
}

export function storePart(source: string, projectDir: string, key: string): void {
  mkdirSync(cacheDir(projectDir), { recursive: true });
  const target = cachePartPath(projectDir, key);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  copyFileSync(source, tmp);
  renameSync(tmp, target);
}

export function isUsable(projectDir: string, entry: CacheEntry): boolean {
  try {
    const part = cachePartPath(projectDir, entry.key);
    return existsSync(part) && statSync(part).size > 0;
  } catch {
    return false;
  }
}
