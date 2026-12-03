import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { startStaticServer, type StaticServer } from '../src/server';
import { launchChrome, openScene, type BrowserSession } from '../src/browser';
import { renderFrame } from '../src/runtime';
import { FrameRenderError, MissingBinaryError, OddCanvasError, SceneLoadTimeoutError } from '../src/errors';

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

describe('failure modes', () => {
  it('rejects odd canvas dimensions', async () => {
    await expect(openScene(session, `${server.url}/odd.html`)).rejects.toBeInstanceOf(OddCanvasError);
  });

  it('reports renderAt errors with the frame', async () => {
    const scene = await openScene(session, `${server.url}/throws.html`);
    const error = await renderFrame(scene.page, 0.3).catch((e) => e);
    expect(error).toBeInstanceOf(FrameRenderError);
  });

  it('names the scene when ready times out', async () => {
    await expect(openScene(session, `${server.url}/never-ready.html`, { timeoutMs: 300 })).rejects.toBeInstanceOf(
      SceneLoadTimeoutError
    );
  });

  it('wraps a missing chrome binary', async () => {
    await expect(launchChrome({ chromePath: 'C:/definitely/not/chrome.exe' })).rejects.toBeInstanceOf(MissingBinaryError);
  });
});
