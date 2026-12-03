import { describe, expect, it } from 'vitest';
import type { SceneModel } from '@moylabs/sdk';
import { updateLayerIn } from '../src/model-ops';
import { createStudioStore, HISTORY_LIMIT } from '../src/studio-store';

const model: SceneModel = {
  version: 1,
  canvas: { width: 320, height: 180 },
  duration: 2,
  layers: [{ id: 'a', type: 'rect', x: 0, y: 0, width: 20, height: 20, fill: '#000' }]
};

const make = () => createStudioStore({ scenePath: 'scenes/a.model.json', kind: 'model', fps: 30, model });

describe('studio store', () => {
  it('commits, undoes, and redoes model edits', () => {
    const store = make();
    store.getState().addLayer('ellipse');
    expect(store.getState().model!.layers).toHaveLength(2);
    expect(store.getState().dirty).toBe(true);
    store.getState().undo();
    expect(store.getState().model!.layers).toHaveLength(1);
    store.getState().redo();
    expect(store.getState().model!.layers).toHaveLength(2);
  });

  it('clears redo after a new edit', () => {
    const store = make();
    store.getState().updateLayer('a', { x: 10 });
    store.getState().undo();
    expect(store.getState().future).toHaveLength(1);
    store.getState().updateLayer('a', { x: 20 });
    expect(store.getState().future).toHaveLength(0);
  });

  it('caps history at HISTORY_LIMIT', () => {
    const store = make();
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) store.getState().updateLayer('a', { x: i });
    expect(store.getState().past).toHaveLength(HISTORY_LIMIT);
  });

  it('clears selection when the selected layer is removed', () => {
    const store = make();
    store.getState().select('a');
    store.getState().removeLayer('a');
    expect(store.getState().selectedId).toBeNull();
  });

  it('keeps earlier history across a drag preview and commit', () => {
    const store = make();
    store.getState().updateLayer('a', { x: 10 });
    const beforeDrag = store.getState().model!;
    store.getState().previewModel(updateLayerIn(beforeDrag, 'a', { x: 50 }));
    const afterDrag = store.getState().model!;
    store.getState().commitFrom(beforeDrag, afterDrag);
    expect(store.getState().past).toHaveLength(2);
    store.getState().undo();
    store.getState().undo();
    expect(store.getState().model!.layers[0].x).toBe(0);
  });

  it('clears dirty when redo returns to the saved model', () => {
    const store = make();
    store.getState().updateLayer('a', { x: 10 });
    store.getState().markSaved();
    expect(store.getState().dirty).toBe(false);
    store.getState().undo();
    expect(store.getState().dirty).toBe(true);
    store.getState().redo();
    expect(store.getState().dirty).toBe(false);
  });

  it('commits a drag from its original snapshot', () => {
    const store = make();
    const original = store.getState().model!;
    const next = { ...original, layers: [{ ...original.layers[0], x: 42 }] };
    store.getState().previewModel(next);
    store.getState().commitFrom(original, next);
    expect(store.getState().past).toHaveLength(1);
    expect(store.getState().dirty).toBe(true);
    store.getState().undo();
    expect(store.getState().model!.layers[0].x).toBe(0);
  });

  it('does not record history for a no-op or freeform scene', () => {
    const store = make();
    store.getState().updateLayer('missing', { x: 1 });
    expect(store.getState().past).toHaveLength(0);
    const free = createStudioStore({ scenePath: 'scenes/raw.html', kind: 'freeform', fps: 30, model: null });
    free.getState().addLayer('rect');
    expect(free.getState().model).toBeNull();
  });
});
