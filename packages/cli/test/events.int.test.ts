import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { eventsCommand } from '../src/commands/events';

describe('eventsCommand', () => {
  it('writes window.EVENTS as json', async () => {
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-e-')), 'events.json');
    const page = resolve(import.meta.dirname, '../../../test/fixtures/hello.html');
    await eventsCommand({ page, out }, { out: () => {}, err: () => {} });
    expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual([{ name: 'tick', t: 0.25 }]);
  });
});
