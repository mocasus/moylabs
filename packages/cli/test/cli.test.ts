import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli';

function makeIO() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out: (m: string) => out.push(m),
    err: (m: string) => err.push(m),
    outText: () => out.join('\n'),
    errText: () => err.join('\n')
  };
}

describe('runCli', () => {
  it('prints the version and exits 0', async () => {
    const io = makeIO();
    expect(await runCli(['--version'], io)).toBe(0);
    expect(io.outText()).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('prints help listing every M1 command', async () => {
    const io = makeIO();
    expect(await runCli(['help'], io)).toBe(0);
    for (const cmd of ['render', 'video', 'stills', 'events', 'new', 'doctor']) {
      expect(io.outText()).toContain(cmd);
    }
  });

  it('returns 1 for an unknown command', async () => {
    const io = makeIO();
    expect(await runCli(['nope'], io)).toBe(1);
    expect(io.errText()).toContain('nope');
  });
});
