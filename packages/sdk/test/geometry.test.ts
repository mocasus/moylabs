import { describe, expect, it } from 'vitest';
import type { Layer } from '../src/model';
import { hitTest, layerBox, resizeBox } from '../src/geometry';

const rect: Layer = { id: 'r', type: 'rect', x: 10, y: 20, width: 100, height: 50, fill: '#000' };

describe('geometry', () => {
  it('computes a box with scale and keyframed position', () => {
    const layer: Layer = { ...rect, scale: 2, keyframes: { x: [{ t: 0, value: 0 }, { t: 1, value: 50 }] } };
    expect(layerBox(layer, 0.5)).toEqual({ x: 25, y: 20, width: 200, height: 100 });
  });

  it('uses the frame size for a sprite without width or height', () => {
    const layer: Layer = { id: 's', type: 'sprite', src: 's.png', frameWidth: 32, frameHeight: 48, x: 5, y: 6 };
    expect(layerBox(layer, 0)).toEqual({ x: 5, y: 6, width: 32, height: 48 });
  });

  it('does not hit a layer before its in-time', () => {
    const layer: Layer = { ...rect, timing: { in: 1 } };
    expect(hitTest([layer], 20, 30, 0)).toBeNull();
    expect(hitTest([layer], 20, 30, 1)).toBe(layer);
  });

  it('hits rotated layers in local space', () => {
    const layer: Layer = { ...rect, rotation: 45 };
    expect(hitTest([layer], 55, 45, 0)).toBe(layer);
  });

  it('clamps resize to a positive size', () => {
    expect(resizeBox({ x: 0, y: 0, width: 100, height: 50 }, 'w', 500, 0)).toEqual({
      x: 99,
      y: 0,
      width: 1,
      height: 50
    });
    expect(resizeBox({ x: 0, y: 0, width: 100, height: 50 }, 'se', 20, 10)).toEqual({
      x: 0,
      y: 0,
      width: 120,
      height: 60
    });
  });
});
