import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { probe } from '@moylabs/engine';
import { renderCommand } from '../src/commands/render';

describe('prores4444', () => {
  it('renders a transparent prores 4444 movie', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-prores-'));
    mkdirSync(join(dir, 'scenes'));
    writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/a.model.json'] }));
    writeFileSync(
      join(dir, 'scenes', 'a.model.json'),
      JSON.stringify({
        version: 1,
        canvas: { width: 320, height: 180 },
        duration: 1,
        layers: [{ id: 'box', type: 'rect', x: 20, y: 20, width: 80, height: 80, fill: '#2c6fe0' }]
      })
    );

    const out = join(dir, 'out', 'video.mov');
    await renderCommand({ project: dir, out, scale: 1, codec: 'prores4444' }, { out: () => {}, err: () => {} });
    expect(existsSync(out)).toBe(true);

    const info = await probe(out);
    expect(info.codec).toBe('prores');
    expect(info.width).toBe(320);
    expect(info.height).toBe(180);
    expect(info.frames).toBe(30);
    expect(info.pixFmt.startsWith('yuva444p')).toBe(true);
  }, 120000);
});
