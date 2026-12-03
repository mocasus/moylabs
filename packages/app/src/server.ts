import { createServer, type ServerResponse } from 'node:http';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  watch,
  writeFileSync
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadProject } from '@moylabs/core';
import { buildModelPage, parseSceneModel } from '@moylabs/sdk';
import {
  emptySelectionFile,
  parseSelection,
  readSelection,
  selectionFor,
  setSceneSelection,
  writeSelection
} from './selection';

export interface ViewerOptions {
  projectDir: string;
  port?: number;
  render?: () => Promise<string>;
}

export interface Viewer {
  url: string;
  close(): Promise<void>;
}

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const studioDir = fileURLToPath(new URL('../studio-dist', import.meta.url));
const require = createRequire(import.meta.url);

function mediaBundle(): string | undefined {
  try {
    return join(dirname(require.resolve('mediabunny')), 'mediabunny.min.mjs');
  } catch {
    return undefined;
  }
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.json': 'application/json; charset=utf-8',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf'
};

const contentType = (file: string) => MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';

function safeJoin(root: string, pathname: string): string | undefined {
  const target = resolve(root, '.' + pathname);
  return target === root || target.startsWith(root + sep) ? target : undefined;
}

function safeRel(root: string, rel: string): string | undefined {
  const target = resolve(root, rel);
  return target === root || target.startsWith(root + sep) ? target : undefined;
}

function modelFile(projectDir: string, scene: string): { file: string } | { status: number; error: string } {
  const file = safeRel(projectDir, scene);
  if (!file) return { status: 404, error: 'scene not found' };
  if (!scene.endsWith('.model.json')) return { status: 400, error: 'scene must be a .model.json file' };
  if (!existsSync(file)) return { status: 404, error: 'scene not found' };
  return { file };
}

function atomicWrite(file: string, contents: string): void {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, contents);
  renameSync(tmp, file);
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req: import('node:http').IncomingMessage, limit = 25 * 1024 * 1024): Promise<string> {
  return new Promise((done, fail) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        fail(new Error('request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => done(Buffer.concat(chunks).toString('utf8')));
    req.on('error', fail);
  });
}

function serveFile(res: ServerResponse, file: string): void {
  let stat;
  try {
    stat = statSync(file);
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
  res.writeHead(200, { 'content-type': contentType(file), 'content-length': stat.size, 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
}

export function startViewer(opts: ViewerOptions): Promise<Viewer> {
  const projectDir = resolve(opts.projectDir);
  const clients = new Set<ServerResponse>();
  const broadcast = () => {
    for (const client of clients) client.write('data: reload\n\n');
  };

  const http = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);

      if (req.method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { ok: true });
        return;
      }
      if (req.method === 'GET' && pathname === '/api/working') {
        try {
          sendJson(res, 200, JSON.parse(readFileSync(join(projectDir, '.moylabs', 'working.json'), 'utf8')));
        } catch {
          sendJson(res, 200, {});
        }
        return;
      }
      if (req.method === 'GET' && pathname === '/api/selection') {
        const scene = new URL(req.url ?? '/', 'http://x').searchParams.get('scene') ?? '';
        const file = readSelection(projectDir) ?? emptySelectionFile();
        const selection = selectionFor(file, scene) ?? { frame: 0, time: 0, marks: [] };
        sendJson(res, 200, { project: file.project, scene, ...selection });
        return;
      }
      if (req.method === 'POST' && pathname === '/api/selection') {
        const body = JSON.parse(await readBody(req)) as Record<string, unknown>;
        const selection = parseSelection(body);
        const file = readSelection(projectDir) ?? emptySelectionFile();
        writeSelection(
          projectDir,
          setSceneSelection(file, selection.scene, {
            frame: selection.frame,
            time: selection.time,
            marks: selection.marks
          })
        );
        if (typeof body.snapshot === 'string' && body.snapshot.startsWith('data:image/png;base64,')) {
          const dir = join(projectDir, 'selection');
          mkdirSync(dir, { recursive: true });
          const name = `${selection.scene.replace(/[\\/]/g, '-').replace(/[^\w.-]/g, '_')}-${selection.frame}.png`;
          writeFileSync(join(dir, name), Buffer.from(body.snapshot.split(',')[1], 'base64'));
        }
        sendJson(res, 200, { ok: true });
        return;
      }
      if (req.method === 'GET' && pathname === '/api/project') {
        try {
          const project = loadProject(join(projectDir, 'project.json'));
          sendJson(res, 200, {
            fps: project.fps,
            scenes: project.scenes.map((path) => ({
              path,
              kind: path.endsWith('.model.json') ? 'model' : 'freeform'
            }))
          });
        } catch (error) {
          sendJson(res, 400, { error: String((error as Error).message ?? error) });
        }
        return;
      }
      if (req.method === 'GET' && pathname === '/__model') {
        const scene = new URL(req.url ?? '/', 'http://x').searchParams.get('scene') ?? '';
        const target = modelFile(projectDir, scene);
        if (!('file' in target)) {
          sendJson(res, target.status, { error: target.error });
          return;
        }
        try {
          const model = parseSceneModel(JSON.parse(readFileSync(target.file, 'utf8')));
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
          res.end(buildModelPage(model));
        } catch (error) {
          sendJson(res, 400, { error: String((error as Error).message ?? error) });
        }
        return;
      }
      if (pathname === '/api/model') {
        const scene = new URL(req.url ?? '/', 'http://x').searchParams.get('scene') ?? '';
        const target = modelFile(projectDir, scene);
        if (!('file' in target)) {
          sendJson(res, target.status, { error: target.error });
          return;
        }
        if (req.method === 'GET') {
          try {
            const model = parseSceneModel(JSON.parse(readFileSync(target.file, 'utf8')));
            sendJson(res, 200, { scene, model });
          } catch (error) {
            sendJson(res, 400, { error: String((error as Error).message ?? error) });
          }
          return;
        }
        if (req.method === 'PUT') {
          try {
            const body = JSON.parse(await readBody(req)) as { model?: unknown };
            const model = parseSceneModel(body.model);
            atomicWrite(target.file, JSON.stringify(model, null, 2));
            broadcast();
            sendJson(res, 200, { ok: true });
          } catch (error) {
            sendJson(res, 400, { error: String((error as Error).message ?? error) });
          }
          return;
        }
      }
      if (req.method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, {
          'content-type': 'text/event-stream',
          'cache-control': 'no-cache',
          connection: 'keep-alive'
        });
        res.write('retry: 1000\n\n');
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
      }
      if (req.method === 'POST' && pathname === '/api/render') {
        if (!opts.render) {
          sendJson(res, 501, { error: 'render is not configured' });
          return;
        }
        try {
          const out = await opts.render();
          sendJson(res, 200, { ok: true, out });
        } catch (error) {
          sendJson(res, 500, { error: String((error as Error).message ?? error) });
        }
        return;
      }

      if (req.method === 'GET') {
        if (pathname === '/moylabs-media.mjs') {
          const file = mediaBundle();
          if (!file || !existsSync(file)) {
            res.writeHead(404);
            res.end();
            return;
          }
          serveFile(res, file);
          return;
        }
        if (pathname === '/studio' || pathname === '/studio/') {
          serveFile(res, join(studioDir, 'index.html'));
          return;
        }
        if (pathname.startsWith('/studio/')) {
          const file = safeJoin(studioDir, pathname.slice('/studio'.length));
          if (!file) {
            res.writeHead(404);
            res.end();
            return;
          }
          serveFile(res, file);
          return;
        }
        if (pathname === '/' || pathname === '/index.html') {
          serveFile(res, join(publicDir, 'index.html'));
          return;
        }
        if (pathname === '/app.js' || pathname === '/app.css') {
          serveFile(res, join(publicDir, pathname));
          return;
        }
        const target = safeJoin(projectDir, pathname);
        if (!target) {
          res.writeHead(404);
          res.end();
          return;
        }
        serveFile(res, target);
        return;
      }

      res.writeHead(404);
      res.end();
    } catch (error) {
      sendJson(res, 500, { error: String((error as Error).message ?? error) });
    }
  });

  let watcher: ReturnType<typeof watch> | undefined;
  try {
    watcher = watch(projectDir, { recursive: true }, (_event, file) => {
      if (
        file &&
        /(^|[\\/])(\.moylabs|selection|out)([\\/]|$)|selection\.json$|\.(png|mp4|h264|tmp)$|manifest\.json$/i.test(
          String(file)
        )
      ) {
        return;
      }
      broadcast();
    });
  } catch {
    try {
      watcher = watch(join(projectDir, 'scenes'), (_event, file) => {
        if (file && String(file).startsWith('.')) return;
        broadcast();
      });
    } catch {
      watcher = undefined;
    }
  }

  return new Promise((done) => {
    http.listen(opts.port ?? 4173, '127.0.0.1', () => {
      const address = http.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      done({
        url: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise<void>((r) => {
            watcher?.close();
            for (const client of clients) client.end();
            clients.clear();
            http.close(() => r());
          })
      });
    });
  });
}
