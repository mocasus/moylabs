import {
  removeKeyframe,
  setKeyframe,
  type Camera,
  type Layer,
  type LayerType,
  type SceneModel,
  type Timing
} from '@moylabs/sdk/browser';

export type KeyframeProp = 'x' | 'y' | 'scale' | 'rotation' | 'opacity';

export function snapTime(t: number, fps: number): number {
  if (fps <= 0) return t;
  return Math.round(t * fps) / fps;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return (
      '{' +
      Object.keys(record)
        .sort()
        .map((key) => JSON.stringify(key) + ':' + canonical(record[key]))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value) ?? 'null';
}

export function sameModel(a: SceneModel, b: SceneModel): boolean {
  return canonical(a) === canonical(b);
}

function defaultLayer(type: LayerType, canvas: { width: number; height: number }): Omit<Layer, 'id' | 'type'> {
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  switch (type) {
    case 'rect':
      return { x: cx - 60, y: cy - 40, width: 120, height: 80, fill: '#2C6FE0' };
    case 'ellipse':
      return { x: cx - 40, y: cy - 40, width: 80, height: 80, fill: '#2C6FE0' };
    case 'text':
      return { x: cx - 80, y: cy, text: 'Text', font: '700 48px sans-serif', color: '#1D1D1F' };
    case 'image':
    case 'video':
      return { x: cx - 80, y: cy - 45, width: 160, height: 90 };
    case 'sprite':
      return {
        x: cx - 32,
        y: cy - 32,
        width: 64,
        height: 64,
        frameWidth: 32,
        frameHeight: 32,
        frames: 1,
        frameRate: 12,
        columns: 1
      };
    case 'group':
      return { x: 0, y: 0, children: [] };
  }
}

function nextId(model: SceneModel, type: LayerType): string {
  const ids = new Set(model.layers.map((layer) => layer.id));
  let n = 1;
  while (ids.has(`${type}-${n}`)) n++;
  return `${type}-${n}`;
}

export function layerById(model: SceneModel, id: string): Layer | undefined {
  return model.layers.find((layer) => layer.id === id);
}

export function updateCameraIn(model: SceneModel, patch: Partial<Camera>): SceneModel {
  return { ...model, camera: { ...(model.camera ?? {}), ...patch } };
}

export function addLayerTo(model: SceneModel, type: LayerType): { model: SceneModel; id: string } {
  const id = nextId(model, type);
  const layer: Layer = { id, type, ...defaultLayer(type, model.canvas) };
  return { model: { ...model, layers: [...model.layers, layer] }, id };
}

export function removeLayerFrom(model: SceneModel, id: string): SceneModel {
  if (!model.layers.some((layer) => layer.id === id)) return model;
  return { ...model, layers: model.layers.filter((layer) => layer.id !== id) };
}

export function updateLayerIn(model: SceneModel, id: string, patch: Partial<Layer>): SceneModel {
  const index = model.layers.findIndex((layer) => layer.id === id);
  if (index < 0) return model;
  const layers = model.layers.slice();
  layers[index] = { ...layers[index], ...patch };
  return { ...model, layers };
}

export function reorderLayerIn(model: SceneModel, id: string, toIndex: number): SceneModel {
  const index = model.layers.findIndex((layer) => layer.id === id);
  if (index < 0) return model;
  const target = Math.max(0, Math.min(toIndex, model.layers.length - 1));
  if (target === index) return model;
  const layers = model.layers.slice();
  const [layer] = layers.splice(index, 1);
  layers.splice(target, 0, layer);
  return { ...model, layers };
}

export function setTimingIn(model: SceneModel, id: string, timing: Timing): SceneModel {
  const index = model.layers.findIndex((layer) => layer.id === id);
  if (index < 0) return model;
  const layers = model.layers.slice();
  layers[index] = { ...layers[index], timing: { ...(layers[index].timing ?? {}), ...timing } };
  return { ...model, layers };
}

export function setKeyframeIn(
  model: SceneModel,
  id: string,
  prop: KeyframeProp,
  t: number,
  value: number
): SceneModel {
  const index = model.layers.findIndex((layer) => layer.id === id);
  if (index < 0) return model;
  const layers = model.layers.slice();
  const layer = layers[index];
  const frames = setKeyframe(layer.keyframes?.[prop], t, value);
  layers[index] = { ...layer, keyframes: { ...(layer.keyframes ?? {}), [prop]: frames } };
  return { ...model, layers };
}

export function removeKeyframeIn(model: SceneModel, id: string, prop: KeyframeProp, t: number): SceneModel {
  const index = model.layers.findIndex((layer) => layer.id === id);
  if (index < 0) return model;
  const frames = model.layers[index].keyframes?.[prop];
  if (!frames) return model;
  const layers = model.layers.slice();
  layers[index] = { ...layers[index], keyframes: { ...(layers[index].keyframes ?? {}), [prop]: removeKeyframe(frames, t) } };
  return { ...model, layers };
}
