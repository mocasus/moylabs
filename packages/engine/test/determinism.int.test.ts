import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { startStaticServer, type StaticServer } from '../src/server';
import { launchChrome, openScene, type BrowserSession } from '../src/browser';
import { renderFrame } from '../src/runtime';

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

describe('determinism', () => {
  it('renders identical pixels for the same frame twice', async () => {
    const shot = async () => {
      const scene = await openScene(session, `${server.url}/hello.html`);
      await renderFrame(scene.page, 0.1);
      return scene.page.evaluate(() => (document.getElementById('c') as HTMLCanvasElement).toDataURL());
    };
    expect(await shot()).toBe(await shot());
  });
});
