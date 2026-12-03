import { describe, expect, it } from 'vitest';
import { benchCommand } from '../src/commands/bench';

describe('bench', () => {
  it('renders a benchmark scene and reports timing', async () => {
    const result = await benchCommand({ frames: 30 }, { out: () => {}, err: () => {} });
    expect(result.frames).toBe(30);
    expect(result.ms).toBeGreaterThan(0);
    expect(result.fps).toBeGreaterThan(0);
  }, 60000);
});
