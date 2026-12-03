import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { startStaticServer, type StaticServer } from '../src/server';
import { launchChrome, openScene, type BrowserSession } from '../src/browser';
import { encodeSceneToH264 } from '../src/encode';
import { FrameRenderError } from '../src/errors';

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

describe('encode error reporting', () => {
  it('reports the frame index when renderAt throws during encoding', async () => {
    const scene = await openScene(session, `${server.url}/throws.html`, { timeoutMs: 5000 });
    const error = await encodeSceneToH264(scene, { fps: 30 }).catch((e) => e);
    expect(error).toBeInstanceOf(FrameRenderError);
    expect((error as FrameRenderError).frame).toBe(7);
    expect((error as FrameRenderError).message).toContain('boom');
  });
});
