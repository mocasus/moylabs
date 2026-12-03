import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { startStaticServer, launchChrome, openScene } from '@moylabs/engine';
import type { CliIO } from '../cli';

export interface StillsArgs {
  page: string;
  outDir: string;
  times: number[];
  format?: 'png' | 'jpg';
  scale?: number;
  chromePath?: string;
}

export async function stillsCommand(args: StillsArgs, io: CliIO): Promise<string[]> {
  const page = resolve(args.page);
  const outDir = resolve(args.outDir);
  const format = args.format ?? 'png';
  mkdirSync(outDir, { recursive: true });
  const server = await startStaticServer(dirname(page), { port: 0 });
  let session: Awaited<ReturnType<typeof launchChrome>> | undefined;
  const files: string[] = [];
  try {
    session = await launchChrome({ chromePath: args.chromePath });
    const scene = await openScene(session, `${server.url}/${basename(page)}`, { scale: args.scale });
    for (const t of args.times) {
      await scene.page.evaluate(async (time) => {
        const result = await (window as any).__moylabs.renderFrame(time);
        if (!result.ok) throw new Error(result.error);
      }, t);
      const dataUrl = await scene.page.evaluate(
        (fmt) => (document.getElementById('c') as HTMLCanvasElement).toDataURL(fmt === 'jpg' ? 'image/jpeg' : 'image/png'),
        format
      );
      const file = join(outDir, `${t.toFixed(2)}.${format}`);
      writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
      files.push(file);
      io.out(`Wrote ${file}`);
    }
    return files;
  } finally {
    await session?.close();
    await server.close();
  }
}
