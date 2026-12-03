import { describe, expect, it } from 'vitest';
import { mapConcurrent } from '../src/pool';

describe('mapConcurrent', () => {
  it('keeps input order even when tasks finish out of order', async () => {
    const delays = [40, 5, 20, 1];
    const out = await mapConcurrent(delays, 2, async (ms, i) => {
      await new Promise((r) => setTimeout(r, ms));
      return i;
    });
    expect(out).toEqual([0, 1, 2, 3]);
  });

  it('never runs more than the limit at once', async () => {
    let active = 0;
    let peak = 0;
    await mapConcurrent([1, 2, 3, 4, 5], 2, async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
    });
    expect(peak).toBeLessThanOrEqual(2);
  });

  it('clamps a non-positive limit to 1', async () => {
    await expect(mapConcurrent([1, 2], 0, async (x) => x)).resolves.toEqual([1, 2]);
  });

  it('waits for in-flight tasks before rejecting', async () => {
    let finished = 0;
    await expect(
      mapConcurrent([1, 2, 3], 2, async (x) => {
        if (x === 1) throw new Error('boom');
        await new Promise((r) => setTimeout(r, 10));
        finished++;
        return x;
      })
    ).rejects.toThrow('boom');
    expect(finished).toBeGreaterThan(0);
  });
});
