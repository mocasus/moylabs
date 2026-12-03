import { describe, expect, it, vi } from 'vitest';

vi.mock('@moylabs/app', () => ({
  startViewer: vi.fn(async () => ({ url: 'http://127.0.0.1:4321', close: async () => {} }))
}));
vi.mock('../src/commands/render', () => ({
  renderCommand: vi.fn(async () => ({ out: 'out.mp4' }))
}));

import { startViewer } from '@moylabs/app';
import { runCli } from '../src/cli';

describe('viewer flags', () => {
  it('forwards the port to the viewer', async () => {
    const code = await runCli(['start', 'example', '--port', '4321'], { out: () => {}, err: () => {} });
    expect(code).toBe(0);
    expect(startViewer).toHaveBeenCalledWith(expect.objectContaining({ port: 4321 }));
  });

  it('opens a one-based scene index', async () => {
    const out: string[] = [];
    const code = await runCli(['edit', 'example', '--scene', '2'], { out: (line) => out.push(line), err: () => {} });
    expect(code).toBe(0);
    expect(out.join('\n')).toContain('http://127.0.0.1:4321?scene=1');
  });
});
