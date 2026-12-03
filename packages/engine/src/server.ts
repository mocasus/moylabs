import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve, sep } from 'node:path';

const require = createRequire(import.meta.url);

function mediaBundle(): string | undefined {
  try {
    return join(dirname(require.resolve('mediabunny')), 'mediabunny.min.mjs');
  } catch {
    return undefined;
  }
}

export interface StaticServer {
  url: string;
  root: string;
  close(): Promise<void>;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf'
};

export function startStaticServer(root: string, opts: { port?: number } = {}): Promise<StaticServer> {
  const base = resolve(root);
  const http = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    if (req.method === 'GET' && pathname === '/moylabs-media.mjs') {
      const file = mediaBundle();
      if (!file || !existsSync(file)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const stat = statSync(file);
      res.writeHead(200, {
        'content-type': 'text/javascript; charset=utf-8',
        'content-length': stat.size,
        'cache-control': 'no-store'
      });
      createReadStream(file).pipe(res);
      return;
    }
    const target = resolve(base, '.' + pathname);
    if (target !== base && !target.startsWith(base + sep)) {
      res.writeHead(404);
      res.end();
      return;
    }
    let stat;
    try {
      stat = statSync(target);
    } catch {
      res.writeHead(404);
      res.end();
      return;
    }
    if (stat.isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      'content-type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
      'content-length': stat.size,
      'cache-control': 'no-store'
    });
    createReadStream(target).pipe(res);
  });

  return new Promise((done) => {
    http.listen(opts.port ?? 0, '127.0.0.1', () => {
      const address = http.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      done({
        url: `http://127.0.0.1:${port}`,
        root: base,
        close: () => new Promise<void>((r) => http.close(() => r()))
      });
    });
  });
}
