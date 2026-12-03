import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { probe } from '@moylabs/engine';
import { importCommand } from '../src/commands/import';
import { renderCommand } from '../src/commands/render';

const PAGE = (label: string) => `<!doctype html><canvas id="c" width="320" height="180"></canvas>
<script>
window.TOTAL = 0.5; window.ready = Promise.resolve();
window.renderAt = (t) => { const x = document.getElementById('c').getContext('2d');
  x.fillStyle = '#204080'; x.fillRect(0, 0, 320, 180); x.fillStyle = '#fff'; x.font = '24px sans-serif';
  x.fillText('${label}', 20, 100); };
</script>`;

describe('import + render', () => {
  it('renders an imported freeform project unchanged', async () => {
    const src = mkdtempSync(join(tmpdir(), 'moylabs-freeform-'));
    mkdirSync(join(src, 'scenes'));
    writeFileSync(
      join(src, 'project.json'),
      JSON.stringify({ fps: 30, scenes: ['scenes/01.html', 'scenes/02.html'] })
    );
    writeFileSync(join(src, 'scenes', '01.html'), PAGE('one'));
    writeFileSync(join(src, 'scenes', '02.html'), PAGE('two'));
    const dest = join(mkdtempSync(join(tmpdir(), 'moylabs-freeform-dest-')), 'copy');
    const report = await importCommand({ source: src, dest }, { out: () => {}, err: () => {} });
    expect(report.compatible).toBe(true);
    const out = join(dest, 'out', 'video.mp4');
    await renderCommand({ project: dest, out, scale: 1 }, { out: () => {}, err: () => {} });
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.width).toBe(320);
    expect(info.height).toBe(180);
    expect(info.frames).toBe(30);
  });
});
