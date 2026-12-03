import { describe, expect, it } from 'vitest';
import { appendFileSync, cpSync, existsSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { renderCommand } from '../src/commands/render';
import { probe } from '@moylabs/engine';

const example = resolve(import.meta.dirname, '../../../example');
const io = { out: () => {}, err: () => {} };

function freshProject() {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-cache-proj-'));
  cpSync(example, dir, {
    recursive: true,
    filter: (src) => !src.split(/[\\/]/).includes('.moylabs') && !src.split(/[\\/]/).includes('out')
  });
  return dir;
}

function outPath() {
  return join(mkdtempSync(join(tmpdir(), 'moylabs-cache-out-')), 'out.mp4');
}

describe('renderCommand cache', () => {
  it('reuses cached scenes and re-renders changed or selected scenes', async () => {
    const project = freshProject();

    const first = await renderCommand({ project, out: outPath(), scale: 1, parallel: 1 }, io);
    expect(first.rendered).toEqual([1, 2]);
    expect(first.reused).toEqual([]);
    expect((await probe(first.out)).frames).toBe(30);

    const second = await renderCommand({ project, out: outPath(), scale: 1, parallel: 1 }, io);
    expect(second.rendered).toEqual([]);
    expect(second.reused).toEqual([1, 2]);
    expect((await probe(second.out)).frames).toBe(30);

    appendFileSync(join(project, 'scenes', '02-outro.html'), '\n<!-- changed -->\n');
    const changed = await renderCommand({ project, out: outPath(), scale: 1, parallel: 1 }, io);
    expect(changed.rendered).toEqual([2]);
    expect(changed.reused).toEqual([1]);

    const only = await renderCommand({ project, out: outPath(), scale: 1, parallel: 1, only: [2] }, io);
    expect(only.rendered).toEqual([2]);
    expect(only.reused).toEqual([1]);
    expect(existsSync(only.out)).toBe(true);
  }, 240000);

  it('renders missing scenes even when only is set on a cold cache', async () => {
    const project = freshProject();
    const result = await renderCommand({ project, out: outPath(), scale: 1, parallel: 1, only: [2] }, io);
    expect(result.rendered).toEqual([1, 2]);
    expect(result.reused).toEqual([]);
    expect((await probe(result.out)).frames).toBe(30);
  }, 240000);
});
