import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeModelPage } from '@moylabs/sdk';
import { stillsCommand } from '../src/commands/stills';

const io = { out: () => {}, err: () => {} };

function model(withEffects: boolean) {
  return {
    version: 1,
    canvas: { width: 160, height: 90 },
    duration: 1,
    background: '#d8dee8',
    comp: withEffects
      ? {
          effects: [
            { type: 'vignette', amount: 0.35, radius: 0.7, softness: 0.4 },
            { type: 'blur', radius: 2, amount: 0.4 },
            { type: 'bloom', strength: 0.3, radius: 8 },
            { type: 'chromatic', amount: 1.5, angle: 0 },
            { type: 'scanlines', amount: 0.2, spacing: 3, speed: 1 },
            { type: 'glitch', amount: 0.2, seed: 4, bands: 5 }
          ]
        }
      : {},
    layers: [
      { id: 'card', type: 'rect', x: 20, y: 20, width: 120, height: 50, fill: '#1f5bff', radius: 8 },
      { id: 'label', type: 'text', x: 28, y: 58, text: 'VFX', font: '700 24px sans-serif', color: '#fff' }
    ]
  };
}

describe('model effects', () => {
  it('renders deterministically and changes the frame', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-vfx-'));
    writeFileSync(join(dir, 'plain.model.json'), JSON.stringify(model(false)));
    writeFileSync(join(dir, 'effects.model.json'), JSON.stringify(model(true)));
    const plainPage = writeModelPage(dir, join(dir, 'plain.model.json'), 0);
    const effectsPage = writeModelPage(dir, join(dir, 'effects.model.json'), 1);

    const first = await stillsCommand({ page: effectsPage, outDir: join(dir, 'a'), times: [0.5], scale: 1 }, io);
    const second = await stillsCommand({ page: effectsPage, outDir: join(dir, 'b'), times: [0.5], scale: 1 }, io);
    const plain = await stillsCommand({ page: plainPage, outDir: join(dir, 'plain'), times: [0.5], scale: 1 }, io);

    const a = readFileSync(first[0]);
    const b = readFileSync(second[0]);
    const c = readFileSync(plain[0]);
    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
  }, 120000);
});
