import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const root = resolve(import.meta.dirname, '../../..');
const skill = join(root, 'skills', 'moylabs');

describe('moylabs skill', () => {
  it('has frontmatter and references', () => {
    const text = readFileSync(join(skill, 'SKILL.md'), 'utf8');
    expect(text.startsWith('---')).toBe(true);
    expect(text).toContain('name: moylabs');
    expect(text).toMatch(/description:/);
    expect(text).toContain('scripts/selection.mjs');
    expect(text).not.toContain('node skills/moylabs/scripts/selection.mjs');
    for (const ref of ['page-contract', 'scene-model', 'cli', 'review-notes']) {
      expect(existsSync(join(skill, 'references', `${ref}.md`))).toBe(true);
    }
  });

  it('refuses to install inside itself', () => {
    expect(() =>
      execFileSync(process.execPath, [join(skill, 'scripts', 'install.mjs'), join(skill, '.claude', 'skills')], {
        cwd: root,
        stdio: 'pipe'
      })
    ).toThrow();
  });

  it('handles a missing or empty selection', () => {
    const emptyDir = mkdtempSync(join(tmpdir(), 'moylabs-no-selection-'));
    expect(() =>
      execFileSync(process.execPath, [join(skill, 'scripts', 'selection.mjs'), emptyDir], {
        cwd: root,
        stdio: 'pipe'
      })
    ).toThrow();

    writeFileSync(
      join(emptyDir, 'selection.json'),
      JSON.stringify({ project: 'project.json', scene: 'scenes/a.html', marks: [] })
    );
    const emptyOut = execFileSync(process.execPath, [join(skill, 'scripts', 'selection.mjs'), emptyDir], {
      cwd: root
    }).toString();
    expect(emptyOut).toContain('No notes yet.');

    writeFileSync(
      join(emptyDir, 'selection.json'),
      JSON.stringify({
        project: 'project.json',
        scene: 'scenes/a.html',
        marks: [{ id: '1', type: 'point', x: 1, y: 1, note: '', frame: 0, time: 0 }]
      })
    );
    const noNote = execFileSync(process.execPath, [join(skill, 'scripts', 'selection.mjs'), emptyDir], {
      cwd: root
    }).toString();
    expect(noNote).toContain('(no note)');
  });

  it('prints notes from every scene in v2', () => {
    const project = mkdtempSync(join(tmpdir(), 'moylabs-notes-v2-'));
    writeFileSync(
      join(project, 'selection.json'),
      JSON.stringify({
        version: 2,
        project: 'project.json',
        scenes: {
          'scenes/a.html': {
            frame: 0,
            time: 0,
            marks: [{ id: '1', type: 'point', x: 1, y: 1, note: 'scene a note', frame: 12, time: 0.4 }]
          },
          'scenes/b.html': {
            frame: 0,
            time: 0,
            marks: [{ id: '2', type: 'point', x: 1, y: 1, note: 'scene b note', frame: 3, time: 0.1 }]
          }
        }
      })
    );
    const out = execFileSync(process.execPath, [join(skill, 'scripts', 'selection.mjs'), project], {
      cwd: root
    }).toString();
    expect(out).toContain('scenes/a.html');
    expect(out).toContain('scene a note');
    expect(out).toContain('scenes/b.html');
    expect(out).toContain('scene b note');
  });

  it('installs into an agent skills folder', () => {
    const target = mkdtempSync(join(tmpdir(), 'moylabs-skill-'));
    execFileSync(process.execPath, [join(skill, 'scripts', 'install.mjs'), target], { cwd: root });
    expect(existsSync(join(target, 'moylabs', 'SKILL.md'))).toBe(true);
    expect(existsSync(join(target, 'moylabs', 'scripts', 'selection.mjs'))).toBe(true);
  });

  it('prints review notes by number', () => {
    const project = mkdtempSync(join(tmpdir(), 'moylabs-notes-'));
    writeFileSync(
      join(project, 'selection.json'),
      JSON.stringify({
        project: 'project.json',
        scene: 'scenes/a.html',
        frame: 0,
        time: 0,
        marks: [
          { id: '1', type: 'point', x: 1, y: 1, note: 'make it pop', frame: 12, time: 0.4 },
          { id: '2', type: 'box', x: 1, y: 1, w: 2, h: 2, note: 'tighten', frame: 18, time: 0.6 }
        ]
      })
    );
    const out = execFileSync(process.execPath, [join(skill, 'scripts', 'selection.mjs'), project], {
      cwd: root
    }).toString();
    expect(out).toContain('#1');
    expect(out).toContain('make it pop');
    expect(out).toContain('#2');
    expect(out).toContain('tighten');
  });
});
