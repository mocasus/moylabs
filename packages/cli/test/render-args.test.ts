import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/commands/render', () => ({
  renderCommand: vi.fn(async () => 'out.mp4')
}));

import { renderCommand } from '../src/commands/render';
import { runCli } from '../src/cli';

describe('render flags', () => {
  it('forwards parallel, codec, and bitrate', async () => {
    await runCli(
      ['render', 'example', 'out.mp4', '--parallel', '2', '--codec', 'hevc', '--bitrate', '9000000'],
      { out: () => {}, err: () => {} }
    );
    expect(renderCommand).toHaveBeenCalledWith(
      expect.objectContaining({ parallel: 2, codec: 'hevc', bitrate: 9000000 }),
      expect.anything()
    );
  });

  it('forwards only as numbers', async () => {
    await runCli(['render', 'example', 'out.mp4', '--only', '2,3'], { out: () => {}, err: () => {} });
    expect(renderCommand).toHaveBeenLastCalledWith(expect.objectContaining({ only: [2, 3] }), expect.anything());
  });
});
