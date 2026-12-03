import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { runCli } from '../src/cli';

const FAKE = `import { copyFileSync, writeFileSync } from 'node:fs';
const [input, out] = process.argv.slice(2);
if (out.endsWith('.json')) writeFileSync(out, JSON.stringify({ points: [] }));
else copyFileSync(input, out);
`;

const io = () => ({ out: () => {}, err: () => {} });

describe('media tool adapters', () => {
  it('runs depth, matte, and track through external commands', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-tool-'));
    const tool = join(dir, 'fake-tool.mjs');
    writeFileSync(tool, FAKE);
    const input = join(dir, 'input.bin');
    writeFileSync(input, 'pixels');
    const template = `node "${tool}" "{in}" "{out}"`;

    const depth = join(dir, 'depth.png');
    expect(await runCli(['depth', input, depth, '--cmd', template], io())).toBe(0);
    expect(existsSync(depth)).toBe(true);

    const matte = join(dir, 'matte.png');
    expect(await runCli(['matte', input, matte, '--cmd', template], io())).toBe(0);
    expect(existsSync(matte)).toBe(true);

    const track = join(dir, 'track.json');
    expect(await runCli(['track', input, track, '--cmd', template], io())).toBe(0);
    expect(existsSync(track)).toBe(true);
  });

  it('fails cleanly when no tool is configured', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-tool-'));
    const input = join(dir, 'input.bin');
    writeFileSync(input, 'pixels');
    const errors: string[] = [];
    const code = await runCli(['depth', input, join(dir, 'out.png')], {
      out: () => {},
      err: (message) => errors.push(message)
    });
    expect(code).toBe(1);
    expect(errors.join('\n')).toContain('depth');
  });
});
