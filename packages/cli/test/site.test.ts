import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../..');
const site = join(root, 'site');

describe('site', () => {
  it('ships an index, styles, script, and server', () => {
    for (const file of ['index.html', 'styles.css', 'main.js']) {
      expect(existsSync(join(site, file))).toBe(true);
    }
    expect(existsSync(join(root, 'scripts', 'serve-site.mjs'))).toBe(true);
  });

  it('has the landing sections and local assets', () => {
    const html = readFileSync(join(site, 'index.html'), 'utf8');
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<title>moylabs');
    for (const id of ['why', 'studio', 'cli', 'skills', 'roadmap', 'start']) {
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain('href="styles.css"');
    expect(html).toContain('src="main.js"');
    expect(html).not.toMatch(/<link[^>]+href="https?:/);
    expect(html).not.toMatch(/<script[^>]+src="https?:/);
    expect(existsSync(join(site, '.nojekyll'))).toBe(true);
    const pages = readFileSync(join(root, '.github', 'workflows', 'pages.yml'), 'utf8');
    expect(pages).toContain('upload-pages-artifact');
    expect(pages).toContain('path: site');
  });

  it('keeps the stylesheet substantive', () => {
    const css = readFileSync(join(site, 'styles.css'), 'utf8');
    expect(css.length).toBeGreaterThan(2000);
    expect(css).toContain('@media');
    expect(css).toContain(':focus-visible');
  });
});
