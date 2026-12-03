import { valueAt } from './easing';
import type { Layer } from './model';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const TEXT_FALLBACK_SIZE = 48;

export function estimateTextSize(layer: Layer): { width: number; height: number } {
  const match = layer.font?.match(/(\d+(?:\.\d+)?)px/);
  const size = match ? Number(match[1]) : TEXT_FALLBACK_SIZE;
  return { width: (layer.text?.length ?? 0) * size * 0.55, height: size };
}

function isActive(layer: Layer, t: number): boolean {
  const timing = layer.timing ?? {};
  if (timing.in !== undefined && t < timing.in) return false;
  if (timing.out !== undefined && t > timing.out) return false;
  return true;
}

export function layerBox(layer: Layer, t: number): Box {
  const x = valueAt(layer.keyframes?.x, t, layer.x ?? 0);
  const y = valueAt(layer.keyframes?.y, t, layer.y ?? 0);
  const scale = valueAt(layer.keyframes?.scale, t, layer.scale ?? 1);

  if (layer.type === 'group' && layer.children && layer.children.length > 0) {
    const boxes = layer.children.map((child) => layerBox(child, t));
    const minX = Math.min(...boxes.map((box) => box.x));
    const minY = Math.min(...boxes.map((box) => box.y));
    const maxX = Math.max(...boxes.map((box) => box.x + box.width));
    const maxY = Math.max(...boxes.map((box) => box.y + box.height));
    return { x: x + minX * scale, y: y + minY * scale, width: (maxX - minX) * scale, height: (maxY - minY) * scale };
  }

  const size =
    layer.type === 'text' && (layer.width === undefined || layer.height === undefined)
      ? estimateTextSize(layer)
      : {
          width: layer.width ?? (layer.type === 'sprite' ? layer.frameWidth ?? 0 : 0),
          height: layer.height ?? (layer.type === 'sprite' ? layer.frameHeight ?? 0 : 0)
        };

  return { x, y, width: size.width * scale, height: size.height * scale };
}

function pointInBox(px: number, py: number, box: Box, rotation: number): boolean {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  let dx = px - cx;
  let dy = py - cy;
  if (rotation) {
    const radians = (-rotation * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    dx = rx;
    dy = ry;
  }
  return Math.abs(dx) <= box.width / 2 && Math.abs(dy) <= box.height / 2;
}

export function hitTest(layers: Layer[], x: number, y: number, t: number): Layer | null {
  for (let index = layers.length - 1; index >= 0; index--) {
    const layer = layers[index];
    if (!isActive(layer, t)) continue;
    const rotation = valueAt(layer.keyframes?.rotation, t, layer.rotation ?? 0);
    if (pointInBox(x, y, layerBox(layer, t), rotation)) return layer;
  }
  return null;
}

export function resizeBox(box: Box, handle: ResizeHandle, dx: number, dy: number): Box {
  let { x, y, width, height } = box;
  const right = box.x + box.width;
  const bottom = box.y + box.height;

  if (handle.includes('w')) {
    x = box.x + dx;
    width = right - x;
  }
  if (handle.includes('e')) {
    width = box.width + dx;
  }
  if (handle.includes('n')) {
    y = box.y + dy;
    height = bottom - y;
  }
  if (handle.includes('s')) {
    height = box.height + dy;
  }

  if (width < 1) {
    if (handle.includes('w')) x = right - 1;
    width = 1;
  }
  if (height < 1) {
    if (handle.includes('n')) y = bottom - 1;
    height = 1;
  }

  return { x, y, width, height };
}
