import { writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { startStaticServer, launchChrome, openScene } from '@moylabs/engine';
import type { CliIO } from '../cli';

export interface EventsArgs {
  page: string;
  out: string;
  chromePath?: string;
}

export async function eventsCommand(args: EventsArgs, io: CliIO): Promise<string> {
  const page = resolve(args.page);
  const out = resolve(args.out);
  const server = await startStaticServer(dirname(page), { port: 0 });
  let session: Awaited<ReturnType<typeof launchChrome>> | undefined;
  try {
    session = await launchChrome({ chromePath: args.chromePath });
    const scene = await openScene(session, `${server.url}/${basename(page)}`);
    writeFileSync(out, JSON.stringify(scene.events, null, 2));
    io.out(`Wrote ${out}`);
    return out;
  } finally {
    await session?.close();
    await server.close();
  }
}
