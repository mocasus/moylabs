import { describe, expect, it } from 'vitest';
import type { SceneModel } from '@moylabs/sdk';
import {
  addLayerTo,
  removeLayerFrom,
  sameModel,
  setKeyframeIn,
  reorderLayerIn,
  snapTime,
  updateCameraIn,
  updateLayerIn
} from '../src/model-ops';

const base: SceneModel = {
  version: 1,
  canvas: { width: 320, height: 180 },
  duration: 2,
  background: '#fff',
  layers: [{ id: 'a', type: 'rect', x: 0, y: 0, width: 20, height: 20, fill: '#000' }]
};

describe('model ops', () => {
  it('adds a layer without mutating the input and returns its id', () => {
    const { model, id } = addLayerTo(base, 'ellipse');
    expect(base.layers).toHaveLength(1);
    expect(model.layers).toHaveLength(2);
    expect(model.layers[1].id).toBe(id);
  });

  it('creates a sprite layer with sheet defaults', () => {
    const { model, id } = addLayerTo(base, 'sprite');
    const layer = model.layers.find((item) => item.id === id)!;
    expect(layer.type).toBe('sprite');
    expect(layer.frames).toBe(1);
    expect(layer.frameWidth).toBe(32);
    expect(layer.frameRate).toBe(12);
  });

  it('creates a video layer with a default size', () => {
    const { model, id } = addLayerTo(base, 'video');
    const layer = model.layers.find((item) => item.id === id)!;
    expect(layer.type).toBe('video');
    expect(layer.width).toBe(160);
  });

  it('removes a layer by id', () => {
    expect(removeLayerFrom(base, 'a').layers).toHaveLength(0);
  });

  it('reorders layers and clamps the index', () => {
    const two = addLayerTo(base, 'text').model;
    const moved = reorderLayerIn(two, two.layers[1].id, 0);
    expect(moved.layers[0].id).toBe(two.layers[1].id);
    expect(reorderLayerIn(two, 'a', 99).layers[1].id).toBe('a');
  });

  it('replaces a keyframe at the same time instead of duplicating it', () => {
    const m1 = setKeyframeIn(base, 'a', 'x', 1, 10);
    const m2 = setKeyframeIn(m1, 'a', 'x', 1, 25);
    expect(m2.layers[0].keyframes?.x).toEqual([{ t: 1, value: 25 }]);
  });

  it('treats key order as irrelevant when comparing models', () => {
    const reordered: SceneModel = {
      ...base,
      layers: [{ id: 'a', type: 'rect', fill: '#000', width: 20, height: 20, x: 0, y: 0 }]
    };
    expect(sameModel(base, reordered)).toBe(true);
    expect(sameModel(base, { ...base, duration: 3 })).toBe(false);
  });

  it('snaps a time to the nearest frame', () => {
    expect(snapTime(0.51, 30)).toBeCloseTo(0.5, 5);
    expect(snapTime(0.99, 30)).toBeCloseTo(1, 5);
  });

  it('updates the camera without touching layers', () => {
    const next = updateCameraIn(base, { x: 5, zoom: 2 });
    expect(next.camera).toEqual({ x: 5, zoom: 2 });
    expect(next.layers).toBe(base.layers);
  });

  it('ignores updates to an unknown layer', () => {
    expect(updateLayerIn(base, 'missing', { x: 5 })).toBe(base);
  });
});
