import { describe, expect, it } from 'vitest';
import { parseSceneModel } from '../src/model';
import { cameraAt, projectPoint, screenDeltaToModel, unprojectPoint } from '../src/camera';

const canvas = { width: 200, height: 100 };

describe('camera', () => {
  it('defaults to an identity view centred on the canvas', () => {
    const camera = cameraAt(undefined, 0, canvas);
    expect(camera).toEqual({ x: 100, y: 50, zoom: 1, rotation: 0 });
    expect(projectPoint({ x: 30, y: 20 }, camera, canvas)).toEqual({ x: 30, y: 20 });
  });

  it('reads keyframed camera values', () => {
    const camera = { x: 0, keyframes: { x: [{ t: 0, value: 0 }, { t: 1, value: 100 }] } };
    expect(cameraAt(camera, 0.5, canvas).x).toBeCloseTo(50);
  });

  it('round-trips project and unproject at zoom and rotation', () => {
    const camera = { x: 40, y: 30, zoom: 2, rotation: 30 };
    const point = { x: 75, y: 55 };
    const screen = projectPoint(point, camera, canvas);
    const back = unprojectPoint(screen, camera, canvas);
    expect(back.x).toBeCloseTo(point.x);
    expect(back.y).toBeCloseTo(point.y);
  });

  it('scales and rotates screen deltas', () => {
    expect(screenDeltaToModel({ x: 20, y: 0 }, { x: 0, y: 0, zoom: 2, rotation: 0 })).toEqual({ x: 10, y: 0 });
    const rotated = screenDeltaToModel({ x: 10, y: 0 }, { x: 0, y: 0, zoom: 1, rotation: 90 });
    expect(rotated.x).toBeCloseTo(0);
    expect(rotated.y).toBeCloseTo(10);
  });

  it('rejects non-positive zoom keyframes and clamps defensive input', () => {
    expect(() =>
      parseSceneModel({
        version: 1,
        canvas: { width: 200, height: 100 },
        duration: 1,
        camera: { keyframes: { zoom: [{ t: 0, value: 0 }] } },
        layers: []
      })
    ).toThrow();

    const camera = cameraAt({ keyframes: { zoom: [{ t: 0, value: 0 }] } }, 0, canvas);
    expect(camera.zoom).toBeGreaterThan(0);

    const back = unprojectPoint({ x: 10, y: 10 }, { x: 0, y: 0, zoom: 0, rotation: 0 }, canvas);
    expect(Number.isFinite(back.x)).toBe(true);
    expect(Number.isFinite(back.y)).toBe(true);
  });

  it('accepts a camera in the model schema', () => {
    const model = parseSceneModel({
      version: 1,
      canvas: { width: 200, height: 100 },
      duration: 1,
      camera: { x: 10, y: 20, zoom: 2, rotation: 5, keyframes: { zoom: [{ t: 0, value: 1 }, { t: 1, value: 2 }] } },
      layers: []
    });
    expect(model.camera?.zoom).toBe(2);
  });
});
