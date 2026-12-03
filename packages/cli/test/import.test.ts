import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { importCommand } from '../src/commands/import';
import { runCli } from '../src/cli';

function freeformProject() {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-import-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/a.html'] }));
  writeFileSync(join(dir, 'scenes', 'a.html'), '<canvas id="c" width="320" height="180"></canvas>');
  return dir;
}

const io = () => ({ out: () => {}, err: () => {} });

describe('importCommand', () => {
  it('reports a compatible freeform project', async () => {
    const dir = freeformProject();
    const report = await importCommand({ source: dir }, io());
    expect(report.fps).toBe(30);
    expect(report.scenes).toEqual([{ path: 'scenes/a.html', kind: 'freeform', exists: true }]);
    expect(report.compatible).toBe(true);
    expect(await runCli(['import', dir], io())).toBe(0);
  });

  it('reports every missing file and exits 1', async () => {
    const dir = freeformProject();
    writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/a.html', 'scenes/b.html'] }));
    const report = await importCommand({ source: dir }, io());
    expect(report.compatible).toBe(false);
    expect(report.errors).toHaveLength(1);
    expect(report.errors[0]).toContain('b.html');
    expect(await runCli(['import', dir], io())).toBe(1);
  });

  it('reports a missing source instead of crashing', async () => {
    const missing = join(tmpdir(), `moylabs-missing-${Date.now()}`);
    const report = await importCommand({ source: missing }, io());
    expect(report.compatible).toBe(false);
    expect(report.errors[0]).toMatch(/project/i);
    expect(await runCli(['import', missing], io())).toBe(1);
  });

  it('reports an invalid project.json', async () => {
    const dir = freeformProject();
    writeFileSync(join(dir, 'project.json'), '{nope');
    const report = await importCommand({ source: dir }, io());
    expect(report.compatible).toBe(false);
    expect(report.errors[0]).toMatch(/project/i);
  });

  it('rejects a destination inside the source', async () => {
    const dir = freeformProject();
    const report = await importCommand({ source: dir, dest: join(dir, 'copy') }, io());
    expect(report.compatible).toBe(false);
    expect(existsSync(join(dir, 'copy'))).toBe(false);
  });

  it('copies into a destination and validates the copy', async () => {
    const dir = freeformProject();
    const dest = join(mkdtempSync(join(tmpdir(), 'moylabs-import-dest-')), 'copy');
    const report = await importCommand({ source: dir, dest }, io());
    expect(report.compatible).toBe(true);
    expect(existsSync(join(dest, 'project.json'))).toBe(true);
    expect(existsSync(join(dest, 'scenes', 'a.html'))).toBe(true);
    expect(report.project).toBe(join(dest, 'project.json'));
  });
});
