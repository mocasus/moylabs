import { valueAt } from './easing';
import type { Camera } from './model';

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  rotation: number;
}

export function cameraAt(camera: Camera | undefined, t: number, canvas: Size): CameraState {
  const frames = camera?.keyframes;
  return {
    x: valueAt(frames?.x, t, camera?.x ?? canvas.width / 2),
    y: valueAt(frames?.y, t, camera?.y ?? canvas.height / 2),
    zoom: valueAt(frames?.zoom, t, camera?.zoom ?? 1),
    rotation: valueAt(frames?.rotation, t, camera?.rotation ?? 0)
  };
}

export function projectPoint(point: Point, camera: CameraState, canvas: Size): Point {
  const dx = point.x - camera.x;
  const dy = point.y - camera.y;
  const radians = (-camera.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return {
    x: canvas.width / 2 + (dx * cos - dy * sin) * camera.zoom,
    y: canvas.height / 2 + (dx * sin + dy * cos) * camera.zoom
  };
}

export function unprojectPoint(point: Point, camera: CameraState, canvas: Size): Point {
  const sx = (point.x - canvas.width / 2) / camera.zoom;
  const sy = (point.y - canvas.height / 2) / camera.zoom;
  const radians = (camera.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { x: camera.x + sx * cos - sy * sin, y: camera.y + sx * sin + sy * cos };
}

export function screenDeltaToModel(delta: Point, camera: CameraState): Point {
  const radians = (camera.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return {
    x: (delta.x * cos - delta.y * sin) / camera.zoom,
    y: (delta.x * sin + delta.y * cos) / camera.zoom
  };
}
