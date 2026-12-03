import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { startStaticServer, type StaticServer } from '../src/server';
import { launchChrome, openScene, type BrowserSession } from '../src/browser';
import { encodeSceneToH264 } from '../src/encode';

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

describe('long scene', () => {
  it('encodes a 1080p scene without exhausting memory', async () => {
    const scene = await openScene(session, `${server.url}/large.html`, { timeoutMs: 60000 });
    const video = await encodeSceneToH264(scene, { fps: 30 });
    expect(video.width).toBe(1920);
    expect(video.height).toBe(1080);
    expect(video.frames).toBe(30);
    expect(video.data.length).toBeGreaterThan(1000);
  });
});
