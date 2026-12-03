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

describe('encodeSceneToH264', () => {
  it('encodes every frame as annex-b h264', async () => {
    const scene = await openScene(session, `${server.url}/hello.html`);
    const video = await encodeSceneToH264(scene, { fps: 30 });
    expect(video.frames).toBe(15);
    expect(video.width).toBe(320);
    expect(video.height).toBe(180);
    expect(video.data.length).toBeGreaterThan(100);
    const hasStartCode = (() => {
      for (let i = 0; i < Math.min(video.data.length - 3, 64); i++) {
        if (video.data[i] === 0 && video.data[i + 1] === 0 && video.data[i + 2] === 0 && video.data[i + 3] === 1) return true;
      }
      return false;
    })();
    expect(hasStartCode).toBe(true);
  });
});
