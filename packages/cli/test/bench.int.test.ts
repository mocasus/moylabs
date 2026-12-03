import { describe, expect, it } from 'vitest';
import { benchCommand } from '../src/commands/bench';

describe('bench', () => {
  it('renders a benchmark scene and reports timing', async () => {
    const result = await benchCommand({ frames: 30 }, { out: () => {}, err: () => {} });
    expect(result.frames).toBe(30);
    expect(result.width).toBe(320);
    expect(result.height).toBe(180);
    expect(result.ms).toBeGreaterThan(0);
    expect(result.fps).toBeGreaterThan(0);
  }, 60000);

  it('accepts custom dimensions', async () => {
    const result = await benchCommand({ frames: 15, width: 160, height: 90 }, { out: () => {}, err: () => {} });
    expect(result).toMatchObject({ frames: 15, width: 160, height: 90 });
  }, 60000);
});
