import { describe, expect, it } from 'vitest';
import { easeValue, valueAt } from '../src/easing';
import { defineScene } from '../src/model';

describe('easing', () => {
  it('has a linear midpoint', () => {
    expect(easeValue('linear', 0.5)).toBe(0.5);
  });

  it('has an easeInOut midpoint', () => {
    expect(easeValue('easeInOut', 0.5)).toBeCloseTo(0.5);
  });

  it('clamps keyframes before and after', () => {
    const frames = [
      { t: 1, value: 10 },
      { t: 2, value: 20 }
    ];
    expect(valueAt(frames, 0, 5)).toBe(10);
    expect(valueAt(frames, 3, 5)).toBe(20);
    expect(valueAt(frames, 1.5, 0)).toBe(15);
  });

  it('rejects a model without a canvas', () => {
    expect(() => defineScene({ version: 1, duration: 1, layers: [] } as never)).toThrow();
  });
});
