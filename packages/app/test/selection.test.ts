import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseSelection, readSelection, writeSelection } from '../src/selection';

describe('selection', () => {
  it('parses a minimal selection with defaults', () => {
    expect(parseSelection({ scene: 'scenes/a.html' })).toEqual({
      project: 'project.json',
      scene: 'scenes/a.html',
      frame: 0,
      time: 0,
      marks: []
    });
  });

  it('rejects a negative frame', () => {
    expect(() =>
      parseSelection({ scene: 'a.html', marks: [{ id: '1', type: 'point', x: 0, y: 0, frame: -1, time: 0 }] })
    ).toThrow();
  });

  it('reads a missing file as null and round-trips', () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-sel-'));
    expect(readSelection(dir)).toBeNull();
    const selection = parseSelection({
      scene: 'scenes/a.html',
      marks: [{ id: '1', type: 'box', x: 1, y: 2, w: 3, h: 4, note: 'move it', frame: 3, time: 0.1 }]
    });
    writeSelection(dir, selection);
    expect(readSelection(dir)).toEqual(selection);
  });
});
