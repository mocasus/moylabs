import { basename, dirname, resolve } from 'node:path';
import { startStaticServer, launchChrome, openScene, encodeSceneToH264, muxEncoded } from '@moylabs/engine';
import type { CliIO } from '../cli';

export interface VideoArgs {
  page: string;
  out: string;
  fps?: number;
  scale?: number;
  audio?: string;
  chromePath?: string;
}

export async function videoCommand(args: VideoArgs, io: CliIO): Promise<string> {
  const page = resolve(args.page);
  const out = resolve(args.out);
  const fps = args.fps ?? 24;
  const server = await startStaticServer(dirname(page), { port: 0 });
  let session: Awaited<ReturnType<typeof launchChrome>> | undefined;
  try {
    session = await launchChrome({ chromePath: args.chromePath });
    const scene = await openScene(session, `${server.url}/${basename(page)}`, { scale: args.scale });
    io.out(`Rendering ${page} (${scene.width}x${scene.height}, ${fps} fps)`);
    const video = await encodeSceneToH264(scene, { fps });
    const audio = args.audio ? [{ file: resolve(args.audio), start: 0, volume: 1 }] : [];
    await muxEncoded(video, audio, out);
    io.out(`Wrote ${out}`);
    return out;
  } finally {
    await session?.close();
    await server.close();
  }
}
