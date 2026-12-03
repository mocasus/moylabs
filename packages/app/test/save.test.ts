import { describe, expect, it, vi } from 'vitest';
import type { SceneModel } from '@moylabs/sdk';
import { createStudioStore } from '../src/studio-store';

const { saveModel } = vi.hoisted(() => ({ saveModel: vi.fn() }));
vi.mock('../studio/src/api', () => ({ saveModel }));

import { saveStudio } from '../studio/src/save';

const model: SceneModel = {
  version: 1,
  canvas: { width: 320, height: 180 },
  duration: 2,
  layers: [{ id: 'a', type: 'rect', x: 0, y: 0, width: 20, height: 20, fill: '#000' }]
};

const make = () => createStudioStore({ scenePath: 'scenes/a.model.json', kind: 'model', fps: 30, model });

describe('saveStudio', () => {
  it('marks the model saved when it is unchanged', async () => {
    saveModel.mockResolvedValue(undefined);
    const store = make();
    store.getState().updateLayer('a', { x: 5 });
    await saveStudio(store);
    expect(store.getState().dirty).toBe(false);
  });

  it('keeps dirty when the model changes during a save', async () => {
    let release: () => void = () => {};
    saveModel.mockImplementation(() => new Promise<void>((resolve) => (release = resolve)));
    const store = make();
    store.getState().updateLayer('a', { x: 5 });
    const pending = saveStudio(store);
    store.getState().updateLayer('a', { x: 99 });
    release();
    await pending;
    expect(store.getState().model!.layers[0].x).toBe(99);
    expect(store.getState().dirty).toBe(true);
  });
});
