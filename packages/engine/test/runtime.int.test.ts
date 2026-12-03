import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { startStaticServer, type StaticServer } from '../src/server';
import { launchChrome, openScene, type BrowserSession } from '../src/browser';
import { renderFrame } from '../src/runtime';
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

describe('renderFrame', () => {
  it('draws a frame and returns a pixel color', async () => {
    const scene = await openScene(session, `${server.url}/hello.html`);
    await renderFrame(scene.page, 0.1);
    const pixel = await scene.page.evaluate(() => {
      const c = document.getElementById('c') as HTMLCanvasElement;
      return Array.from(c.getContext('2d')!.getImageData(10, 10, 1, 1).data);
    });
    expect(pixel.slice(0, 3)).toEqual([238, 17, 17]);
  });

  it('reports the frame when renderAt throws', async () => {
    const scene = await openScene(session, `${server.url}/throws.html`);
    const error = await renderFrame(scene.page, 0.3).catch((e) => e);
    expect(error).toBeInstanceOf(FrameRenderError);
    expect((error as FrameRenderError).frame).toBeGreaterThan(0);
    expect((error as FrameRenderError).message).toContain('boom');
  });
});
