import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  emptySelectionFile,
  parseSelection,
  parseSelectionFile,
  readSelection,
  selectionFor,
  setSceneSelection,
  writeSelection
} from '../src/selection';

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

  it('parses pencil and range marks', () => {
    const selection = parseSelection({
      scene: 'scenes/a.html',
      marks: [
        { id: 'p', type: 'pencil', x: 0, y: 0, points: [[1, 2], [3, 4]], note: 'draw', frame: 0, time: 0 },
        { id: 'r', type: 'range', x: 0, y: 0, note: 'trim', frame: 3, time: 0.1, endTime: 0.4 }
      ]
    });
    expect(selection.marks[0].points).toEqual([[1, 2], [3, 4]]);
    expect(selection.marks[1].endTime).toBe(0.4);
  });

  it('reads a v1 selection as one scene', () => {
    const file = parseSelectionFile({
      project: 'project.json',
      scene: 'scenes/a.html',
      frame: 4,
      time: 0.13,
      marks: [{ id: '1', type: 'point', x: 1, y: 2, note: 'keep', frame: 4, time: 0.13 }]
    });
    expect(file.version).toBe(2);
    expect(file.scenes['scenes/a.html']).toMatchObject({ frame: 4, time: 0.13 });
    expect(file.scenes['scenes/a.html'].marks[0].note).toBe('keep');
  });

  it('keeps marks separate per scene', () => {
    let file = emptySelectionFile();
    file = setSceneSelection(file, 'a', { frame: 0, time: 0, marks: [] });
    file = setSceneSelection(file, 'b', { frame: 3, time: 0.1, marks: [] });
    expect(selectionFor(file, 'a')?.frame).toBe(0);
    expect(selectionFor(file, 'b')?.frame).toBe(3);
    expect(selectionFor(file, 'c')).toBeUndefined();
  });

  it('reads a missing file as null and round-trips v2', () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-sel-'));
    expect(readSelection(dir)).toBeNull();
    const file = setSceneSelection(emptySelectionFile(), 'scenes/a.html', {
      frame: 3,
      time: 0.1,
      marks: [{ id: '1', type: 'box', x: 1, y: 2, w: 3, h: 4, note: 'move it', frame: 3, time: 0.1 }]
    });
    writeSelection(dir, file);
    expect(readSelection(dir)).toEqual(file);
  });

  it('writes a v1 file through the v2 reader', () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-sel-v1-'));
    const legacy = parseSelection({ scene: 'scenes/a.html', frame: 1, time: 0, marks: [] });
    writeSelection(dir, parseSelectionFile(legacy));
    expect(readSelection(dir)?.scenes['scenes/a.html'].frame).toBe(1);
  });
});
