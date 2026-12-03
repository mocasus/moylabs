import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { startStaticServer, type StaticServer } from '../src/server';
import { launchChrome, openScene, type BrowserSession } from '../src/browser';
import { encodeScene } from '../src/encode';
import { UnsupportedCodecError } from '../src/errors';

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

describe('encodeScene hevc', () => {
  it('encodes hevc or fails with a clear unsupported error', async () => {
    const scene = await openScene(session, `${server.url}/hello.html`);
    const result = await encodeScene(scene, { fps: 30, codec: 'hevc' }).catch((e) => e);
    if (result instanceof UnsupportedCodecError) {
      expect(result.message).toContain('hevc');
    } else {
      expect(result.frames).toBe(15);
      expect(result.codec).toBe('hevc');
    }
  });
});
