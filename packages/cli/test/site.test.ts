import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../..');
const site = join(root, 'site');

describe('site', () => {
  it('ships an index, styles, script, assets, and server', () => {
    for (const file of ['index.html', 'styles.css', 'main.js', '.nojekyll']) {
      expect(existsSync(join(site, file))).toBe(true);
    }
    for (const asset of ['studio.png', 'studio-inspector.png', 'timeline.png', 'viewer.png', 'demo.mp4', 'demo-poster.png']) {
      expect(existsSync(join(site, 'assets', asset))).toBe(true);
    }
    expect(existsSync(join(root, 'scripts', 'serve-site.mjs'))).toBe(true);
    expect(existsSync(join(root, 'docs', 'guide.md'))).toBe(true);
  });

  it('has the landing sections and local assets', () => {
    const html = readFileSync(join(site, 'index.html'), 'utf8');
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<title>moylabs');
    for (const id of ['what', 'demo', 'loop', 'how', 'studio', 'install', 'faq', 'roadmap']) {
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain('assets/demo.mp4');
    expect(html).toContain('poster="assets/demo-poster.png"');
    expect(html).toContain('href="styles.css"');
    expect(html).toContain('src="main.js"');
    expect(html).toContain('src="assets/studio.png"');
    expect(html).not.toMatch(/<link[^>]+href="https?:/);
    expect(html).not.toMatch(/<script[^>]+src="https?:/);

    const pages = readFileSync(join(root, '.github', 'workflows', 'pages.yml'), 'utf8');
    expect(pages).toContain('upload-pages-artifact');
    expect(pages).toContain('path: site');
  });

  it('keeps the stylesheet substantive', () => {
    const css = readFileSync(join(site, 'styles.css'), 'utf8');
    expect(css.length).toBeGreaterThan(4000);
    expect(css).toContain('@media');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('prefers-reduced-motion');
  });
});
