import { describe, expect, it } from 'vitest';
import { parseSceneModel } from '../src/model';
import { spriteFrame, videoTime } from '../src/media';

describe('media', () => {
  it('indexes sprite frames by time and wraps', () => {
    expect(spriteFrame(0, 12, 4, 0)).toBe(0);
    expect(spriteFrame(0.09, 12, 4, 0)).toBe(1);
    expect(spriteFrame(1, 12, 4, 0)).toBe(0); // 12 % 4
    expect(spriteFrame(0.05, 12, 4, 0.1)).toBe(0); // before start
    expect(spriteFrame(0, 0, 4, 0)).toBe(0); // invalid rate
  });

  it('offsets footage by the layer start', () => {
    expect(videoTime(0.5, 2)).toBe(2.5);
    expect(videoTime(-1, 0)).toBe(0);
  });

  it('accepts a sprite layer and comp effects', () => {
    const model = parseSceneModel({
      version: 1,
      canvas: { width: 320, height: 180 },
      duration: 1,
      comp: {
        grain: 0.4,
        light: { x: 160, y: 90, radius: 120, color: '#fff', strength: 0.5 },
        effects: [
          { type: 'vignette', amount: 0.4, radius: 0.7, softness: 0.5 },
          { type: 'blur', radius: 4, amount: 0.5 },
          { type: 'bloom', strength: 0.3, radius: 12 },
          { type: 'chromatic', amount: 2, angle: 10 },
          { type: 'scanlines', amount: 0.2, spacing: 4, speed: 1 },
          { type: 'glitch', amount: 0.3, seed: 7, bands: 6 }
        ]
      },
      layers: [
        {
          id: 'walk',
          type: 'sprite',
          src: 'walk.png',
          frameWidth: 32,
          frameHeight: 32,
          frames: 4,
          frameRate: 12,
          columns: 4
        }
      ]
    });
    expect(model.layers[0].type).toBe('sprite');
    expect(model.comp?.grain).toBe(0.4);
    expect(model.comp?.effects).toHaveLength(6);
    expect(model.comp?.effects?.[3]).toMatchObject({ type: 'chromatic', amount: 2 });
  });
});
