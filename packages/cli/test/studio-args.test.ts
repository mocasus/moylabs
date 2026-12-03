import { describe, expect, it, vi } from 'vitest';

vi.mock('node:child_process', () => ({ exec: vi.fn() }));
vi.mock('@moylabs/app', () => ({
  startViewer: vi.fn(async () => ({ url: 'http://127.0.0.1:4321', close: async () => {} }))
}));
vi.mock('../src/commands/render', () => ({
  renderCommand: vi.fn(async () => ({ out: 'out.mp4' }))
}));

import { startViewer } from '@moylabs/app';
import { runCli } from '../src/cli';

describe('studio command', () => {
  it('starts the viewer on the requested port', async () => {
    const out: string[] = [];
    const code = await runCli(['studio', 'example', '--port', '4321'], { out: (m) => out.push(m), err: () => {} });
    expect(code).toBe(0);
    expect(startViewer).toHaveBeenCalledWith(expect.objectContaining({ port: 4321 }));
    expect(out.join('\n')).toContain('/studio');
  });
});
