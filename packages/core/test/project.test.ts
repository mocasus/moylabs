import { describe, expect, it } from 'vitest';
import { parseProject } from '../src/project';
import { ProjectValidationError } from '../src/errors';

describe('parseProject', () => {
  it('parses a minimal project and defaults audio', () => {
    const p = parseProject({ fps: 30, scenes: ['scenes/a.html'] });
    expect(p.fps).toBe(30);
    expect(p.scenes).toEqual(['scenes/a.html']);
    expect(p.audio).toEqual([]);
  });

  it('defaults audio start and volume', () => {
    const p = parseProject({ fps: 24, scenes: ['a.html'], audio: [{ file: 'm.wav' }] });
    expect(p.audio[0]).toEqual({ file: 'm.wav', start: 0, volume: 1 });
  });

  it('rejects a project with no scenes', () => {
    expect(() => parseProject({ fps: 30, scenes: [] })).toThrow(ProjectValidationError);
  });

  it('rejects a non-positive fps', () => {
    expect(() => parseProject({ fps: 0, scenes: ['a.html'] })).toThrow(ProjectValidationError);
  });
});
