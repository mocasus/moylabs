import { describe, expect, it } from 'vitest';
import { resolveConfig } from '../src/config';
import { parseProject } from '../src/project';

const project = parseProject({ fps: 24, scenes: ['a.html'], codec: 'hevc' });

describe('resolveConfig', () => {
  it('uses project fps and codec, and default scale/parallel', () => {
    const c = resolveConfig(project, {}, 8);
    expect(c).toEqual({ fps: 24, scale: 2, codec: 'hevc', parallel: 3 });
  });

  it('lets overrides win', () => {
    const c = resolveConfig(project, { fps: 30, scale: 1, codec: 'h264', bitrate: 8_000_000, parallel: 1 }, 8);
    expect(c).toEqual({ fps: 30, scale: 1, codec: 'h264', bitrate: 8_000_000, parallel: 1 });
  });

  it('resolves auto to h264', () => {
    expect(resolveConfig(parseProject({ fps: 30, scenes: ['a.html'] }), { codec: 'auto' }, 8).codec).toBe('h264');
  });

  it('clamps parallel to at least 1', () => {
    expect(resolveConfig(project, { parallel: 0 }, 8).parallel).toBe(1);
  });

  it('normalizes only to unique positive scene numbers', () => {
    expect(resolveConfig(project, { only: [2, 2, 1, 0, -1] }, 8).only).toEqual([1, 2]);
  });

  it('leaves only undefined when omitted', () => {
    expect(resolveConfig(project, {}, 8).only).toBeUndefined();
  });
});
