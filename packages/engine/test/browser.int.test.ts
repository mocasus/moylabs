import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { startStaticServer, type StaticServer } from '../src/server';
import { launchChrome, openScene, type BrowserSession } from '../src/browser';
import { OddCanvasError, SceneLoadTimeoutError } from '../src/errors';

let server: StaticServer;
let session: BrowserSession;

beforeAll(async () => {
  server = await startStaticServer(resolve(import.meta.dirname, '../../../test/fixtures'), { port: 0 });
  session = await launchChrome();
});

afterAll(async () => {
  await session?.close();
  await server?.close();
});

describe('openScene', () => {
  it('reads TOTAL, EVENTS and canvas size', async () => {
    const scene = await openScene(session, `${server.url}/hello.html`);
    expect(scene.total).toBe(0.5);
    expect(scene.events).toEqual([{ name: 'tick', t: 0.25 }]);
    expect(scene.width).toBe(320);
    expect(scene.height).toBe(180);
  });

  it('times out when window.ready never resolves', async () => {
    await expect(openScene(session, `${server.url}/never-ready.html`, { timeoutMs: 300 })).rejects.toBeInstanceOf(SceneLoadTimeoutError);
  });
});
