import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { findChromePath } from '../src/browser';

describe('findChromePath', () => {
  it('honours an existing CHROME path', () => {
    const fake = join(mkdtempSync(join(tmpdir(), 'moylabs-c-')), 'chrome.exe');
    writeFileSync(fake, '');
    const previous = process.env.CHROME;
    process.env.CHROME = fake;
    try {
      expect(findChromePath()).toBe(fake);
    } finally {
      if (previous === undefined) delete process.env.CHROME;
      else process.env.CHROME = previous;
    }
  });
});
