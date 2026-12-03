import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { probe } from '@moylabs/engine';
import { captionsCommand } from '../src/commands/captions';
import { renderCommand } from '../src/commands/render';

describe('caption scenes', () => {
  it('renders a caption model to the expected frame count', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-captions-render-'));
    mkdirSync(join(dir, 'scenes'));
    const srt = join(dir, 'talk.srt');
    writeFileSync(srt, '1\n00:00:00,000 --> 00:00:01,000\nHello caption\n');
    await captionsCommand(
      { srt, out: join(dir, 'scenes', 'captions.model.json'), width: 320, height: 180, fontSize: 24 },
      { out: () => {}, err: () => {} }
    );
    writeFileSync(
      join(dir, 'project.json'),
      JSON.stringify({ fps: 30, scenes: ['scenes/captions.model.json'] })
    );

    const out = join(dir, 'out', 'captions.mp4');
    await renderCommand({ project: dir, out, scale: 1 }, { out: () => {}, err: () => {} });
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.width).toBe(320);
    expect(info.height).toBe(180);
    expect(info.frames).toBe(30);
  }, 60000);
});
