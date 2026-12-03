import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Camera, Layer, LayerType, SceneModel, Timing } from '@moylabs/sdk/browser';
import {
  addLayerTo,
  removeKeyframeIn,
  removeLayerFrom,
  reorderLayerIn,
  setKeyframeIn,
  setTimingIn,
  updateCameraIn,
  updateLayerIn,
  type KeyframeProp
} from './model-ops';

export const HISTORY_LIMIT = 100;

export interface StudioInit {
  scenePath: string;
  kind: 'model' | 'freeform';
  fps: number;
  model: SceneModel | null;
}

export interface StudioState {
  scenePath: string;
  kind: 'model' | 'freeform';
  fps: number;
  model: SceneModel | null;
  selectedId: string | null;
  time: number;
  playing: boolean;
  dirty: boolean;
  status: string;
  savedModel: SceneModel | null;
  past: SceneModel[];
  future: SceneModel[];
  select(id: string | null): void;
  setTime(t: number): void;
  setPlaying(playing: boolean): void;
  setStatus(status: string): void;
  commit(next: SceneModel): void;
  commitFrom(previous: SceneModel, next: SceneModel): void;
  previewModel(next: SceneModel): void;
  undo(): void;
  redo(): void;
  addLayer(type: LayerType): string | undefined;
  removeLayer(id: string): void;
  updateLayer(id: string, patch: Partial<Layer>): void;
  reorderLayer(id: string, toIndex: number): void;
  setTiming(id: string, timing: Timing): void;
  updateCamera(patch: Partial<Camera>): void;
  setKeyframe(id: string, prop: KeyframeProp, t: number, value: number): void;
  removeKeyframe(id: string, prop: KeyframeProp, t: number): void;
  markSaved(): void;
  replaceModel(model: SceneModel): void;
}

export type StudioStore = StoreApi<StudioState>;

export function createStudioStore(init: StudioInit): StudioStore {
  return createStore<StudioState>()((set, get) => {
    const commit = (next: SceneModel) => {
      const state = get();
      if (!state.model || state.model === next) return;
      set({
        past: [...state.past, state.model].slice(-HISTORY_LIMIT),
        future: [],
        model: next,
        dirty: next !== state.savedModel
      });
    };

    const mutate = (fn: (model: SceneModel) => SceneModel) => {
      const state = get();
      if (!state.model) return;
      const next = fn(state.model);
      if (next === state.model) return;
      commit(next);
    };

    return {
      scenePath: init.scenePath,
      kind: init.kind,
      fps: init.fps,
      model: init.model,
      selectedId: null,
      time: 0,
      playing: false,
      dirty: false,
      status: '',
      savedModel: init.model,
      past: [],
      future: [],
      select: (id) => set({ selectedId: id }),
      setTime: (t) => {
        const duration = get().model?.duration ?? 0;
        set({ time: Math.max(0, Math.min(t, duration)) });
      },
      setPlaying: (playing) => set({ playing }),
      setStatus: (status) => set({ status }),
      commit,
      commitFrom: (previous, next) => {
        const state = get();
        if (previous === next) return;
        set({
          past: [...state.past, previous].slice(-HISTORY_LIMIT),
          future: [],
          model: next,
          dirty: next !== state.savedModel
        });
      },
      previewModel: (next) => set({ model: next }),
      undo: () => {
        const state = get();
        if (!state.model || state.past.length === 0) return;
        const previous = state.past[state.past.length - 1];
        set({
          model: previous,
          past: state.past.slice(0, -1),
          future: [state.model, ...state.future].slice(0, HISTORY_LIMIT),
          dirty: previous !== state.savedModel
        });
      },
      redo: () => {
        const state = get();
        if (!state.model || state.future.length === 0) return;
        const [next, ...rest] = state.future;
        set({
          model: next,
          past: [...state.past, state.model].slice(-HISTORY_LIMIT),
          future: rest,
          dirty: next !== state.savedModel
        });
      },
      addLayer: (type) => {
        const state = get();
        if (!state.model) return undefined;
        const { model, id } = addLayerTo(state.model, type);
        commit(model);
        set({ selectedId: id });
        return id;
      },
      removeLayer: (id) => {
        const state = get();
        if (!state.model) return;
        const next = removeLayerFrom(state.model, id);
        if (next === state.model) return;
        commit(next);
        if (state.selectedId === id) set({ selectedId: null });
      },
      updateLayer: (id, patch) => mutate((model) => updateLayerIn(model, id, patch)),
      reorderLayer: (id, toIndex) => mutate((model) => reorderLayerIn(model, id, toIndex)),
      setTiming: (id, timing) => mutate((model) => setTimingIn(model, id, timing)),
      updateCamera: (patch) => mutate((model) => updateCameraIn(model, patch)),
      setKeyframe: (id, prop, t, value) => mutate((model) => setKeyframeIn(model, id, prop, t, value)),
      removeKeyframe: (id, prop, t) => mutate((model) => removeKeyframeIn(model, id, prop, t)),
      markSaved: () => set({ savedModel: get().model, dirty: false }),
      replaceModel: (model) => set({ model, savedModel: model, dirty: false, past: [], future: [] })
    };
  });
}
