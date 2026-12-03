import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseSceneModel } from '@moylabs/sdk';
import { captionsCommand } from '../src/commands/captions';
import { cutCommand } from '../src/commands/cut';
import { runCli } from '../src/cli';

const SRT = `1
00:00:00,000 --> 00:00:01,000
Hello

2
00:00:03,000 --> 00:00:04,000
World
`;

describe('captions and cut commands', () => {
  it('writes a caption model and a cut plan', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-captions-'));
    const srt = join(dir, 'talk.srt');
    writeFileSync(srt, SRT);

    const modelPath = join(dir, 'captions.model.json');
    await captionsCommand({ srt, out: modelPath, width: 320, height: 180, fontSize: 20 }, { out: () => {}, err: () => {} });
    const model = parseSceneModel(JSON.parse(readFileSync(modelPath, 'utf8')));
    expect(model.layers).toHaveLength(2);
    expect(model.duration).toBe(4);

    const planPath = join(dir, 'cut.json');
    const retimed = join(dir, 'retimed.srt');
    await cutCommand({ srt, out: planPath, maxGap: 0.5, retimed }, { out: () => {}, err: () => {} });
    const plan = JSON.parse(readFileSync(planPath, 'utf8'));
    expect(plan.removed).toEqual([{ start: 1, end: 3 }]);
    expect(plan.duration).toBe(2);
    expect(readFileSync(retimed, 'utf8')).toContain('00:00:01,000 --> 00:00:02,000');

    expect(await runCli(['captions', srt, modelPath, '--width', '320', '--height', '180'], { out: () => {}, err: () => {} })).toBe(0);
    expect(await runCli(['cut', srt, planPath], { out: () => {}, err: () => {} })).toBe(0);
  });

  it('rejects an empty transcript and an odd canvas', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-captions-'));
    const empty = join(dir, 'empty.srt');
    writeFileSync(empty, '');
    expect(await runCli(['captions', empty, join(dir, 'x.json')], { out: () => {}, err: () => {} })).toBe(1);
    expect(await runCli(['cut', empty, join(dir, 'c.json')], { out: () => {}, err: () => {} })).toBe(1);

    const srt = join(dir, 'talk.srt');
    writeFileSync(srt, SRT);
    expect(
      await runCli(['captions', srt, join(dir, 'y.json'), '--width', '321'], { out: () => {}, err: () => {} })
    ).toBe(1);
    expect(
      await runCli(['captions', srt, join(dir, 'z.json'), '--width', 'abc'], { out: () => {}, err: () => {} })
    ).toBe(1);
  });
});
