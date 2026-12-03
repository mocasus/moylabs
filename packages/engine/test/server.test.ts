import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { startStaticServer, type StaticServer } from '../src/server';

let server: StaticServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('startStaticServer', () => {
  it('serves files with a content type', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-'));
    writeFileSync(join(dir, 'scene.html'), '<h1>hi</h1>');
    server = await startStaticServer(dir, { port: 0 });
    const res = await fetch(`${server.url}/scene.html`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(await res.text()).toBe('<h1>hi</h1>');
  });

  it('returns 404 for a missing file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-'));
    server = await startStaticServer(dir, { port: 0 });
    expect((await fetch(`${server.url}/nope.html`)).status).toBe(404);
  });

  it('blocks path traversal', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-'));
    server = await startStaticServer(dir, { port: 0 });
    expect((await fetch(`${server.url}/..%2f..%2fpackage.json`)).status).toBe(404);
  });
});
