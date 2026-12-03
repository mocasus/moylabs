# moylabs M0–M1: Foundation + Render MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working video engine that renders a project's scene pages to MP4 with audio in headless Chrome, plus the CLI surface (`new`, `render`, `video`, `stills`, `events`, `doctor`) and a green test suite.

**Architecture:** npm workspaces with `core` (project/scene parsing), `engine` (static server, Playwright driver, in-page WebCodecs encoder, ffmpeg muxer), and `cli` (commands). Development runs TypeScript directly through `tsx`; no build step is required in this milestone (publishing/build lands in M10). One renderer: the engine drives the frozen `renderAt(t)` page contract.

**Tech Stack:** TypeScript strict, Node 24+, npm workspaces, `zod`, `commander`, `playwright`, `vitest`, `tsx`, WebCodecs, `ffmpeg`/`ffprobe`.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md`

## Global Constraints

- Node.js >= 24.
- Windows, macOS, and Linux supported; CI runs all three.
- Chrome/Chromium required; `ffmpeg` and `ffprobe` on `PATH`.
- Frozen page contract: `<canvas id="c">`, `window.renderAt(t)`, `window.TOTAL`, `window.ready`, optional `window.EVENTS`, `?t=`, `?scale=`, `window.SCENE_START`.
- Canvas width and height must be even integers.
- TypeScript strict; no `any` in exported signatures.
- No AI image/video generation. No cloud backend. Local-first.
- Runtime package entry is `src/index.ts`; imports between packages use the package name (e.g. `@moylabs/core`). Dev runs via `tsx`; tests via Vitest.
- All paths in errors are absolute resolved paths.
- Test commands are run from the repo root with `npm test` (unit) and `npm run test:int` (integration/e2e).

## Review Focus

1. Odd canvas dimensions → `OddCanvasError` with width/height, before any encode. (Task 5, Task 14)
2. Missing/renamed audio file → `MissingAssetError` naming the resolved path. (Task 3, Task 12)
3. `renderAt(t)` throwing → `FrameRenderError` naming the frame index and the page error. (Task 6, Task 14)
4. Chrome/ffmpeg absent → `MissingBinaryError` with install guidance from `doctor` and `render`. (Task 8, Task 13)
5. Long scene at 1080p → encode returns chunks incrementally; no array of decoded frame images retained. (Task 7, Task 12)
6. `window.ready` never resolves → `SceneLoadTimeoutError` naming the scene URL. (Task 5, Task 14)

---

## Task 1: Workspace scaffold and CLI skeleton

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `vitest.integration.config.ts`
- Create: `.gitignore`
- Create: `packages/core/package.json`, `packages/core/src/index.ts`
- Create: `packages/engine/package.json`, `packages/engine/src/index.ts`
- Create: `packages/cli/package.json`, `packages/cli/src/index.ts`, `packages/cli/src/cli.ts`, `packages/cli/src/bin.ts`
- Test: `packages/cli/test/cli.test.ts`

**Interfaces:**
- Consumes: none.
- Produces: `runCli(argv: string[], io: CliIO): Promise<number>`; `interface CliIO { out(msg: string): void; err(msg: string): void }`.

- [ ] **Step 1: Write the failing test**

`packages/cli/test/cli.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli';

function makeIO() {
  const out: string[] = [];
  const err: string[] = [];
  return { out: (m: string) => out.push(m), err: (m: string) => err.push(m), outText: () => out.join('\n'), errText: () => err.join('\n') };
}

describe('runCli', () => {
  it('prints the version and exits 0', async () => {
    const io = makeIO();
    expect(await runCli(['--version'], io)).toBe(0);
    expect(io.outText()).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('prints help listing every M1 command', async () => {
    const io = makeIO();
    expect(await runCli(['help'], io)).toBe(0);
    for (const cmd of ['render', 'video', 'stills', 'events', 'new', 'doctor']) {
      expect(io.outText()).toContain(cmd);
    }
  });

  it('returns 1 for an unknown command', async () => {
    const io = makeIO();
    expect(await runCli(['nope'], io)).toBe(1);
    expect(io.errText()).toContain('nope');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/cli/test/cli.test.ts`
Expected: FAIL — cannot resolve `../src/cli`.

- [ ] **Step 3: Implement the scaffold and `runCli`**

Root `package.json`:
```json
{
  "name": "moylabs",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24" },
  "workspaces": ["packages/*"],
  "scripts": {
    "moylabs": "tsx packages/cli/src/bin.ts",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:int": "vitest run --config vitest.integration.config.ts"
  },
  "devDependencies": {
    "@types/node": "^24.0.0",
    "playwright": "^1.49.0",
    "tsx": "^4.19.0",
    "typescript": "^5.7.0",
    "vitest": "^2.1.0"
  }
}
```

Root `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "resolveJsonModule": true,
    "types": ["node"]
  },
  "include": ["packages/*/src/**/*.ts", "packages/*/test/**/*.ts", "vitest*.config.ts"]
}
```

`vitest.config.ts` (explicit aliases so tests run against source):
```ts
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  resolve: { alias: { '@moylabs/core': r('./packages/core/src/index.ts'), '@moylabs/engine': r('./packages/engine/src/index.ts') } },
  test: { environment: 'node', include: ['packages/*/test/**/*.test.ts'], exclude: ['**/*.int.test.ts', '**/node_modules/**'] }
});
```

`vitest.integration.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  resolve: { alias: { '@moylabs/core': r('./packages/core/src/index.ts'), '@moylabs/engine': r('./packages/engine/src/index.ts') } },
  test: { environment: 'node', include: ['packages/*/test/**/*.int.test.ts'], testTimeout: 60000, hookTimeout: 60000 }
});
```

Each package `package.json` uses `"version": "0.0.0"`, `"type": "module"`, `"main": "src/index.ts"`, `"types": "src/index.ts"`, `"exports": { ".": "./src/index.ts" }`, and name `@moylabs/core` / `@moylabs/engine` / `@moylabs/cli`. Runtime dependencies live on the package that uses them: `@moylabs/core` depends on `zod`; `@moylabs/engine` depends on `playwright` and `@moylabs/core`; `@moylabs/cli` depends on `commander`, `@moylabs/core`, and `@moylabs/engine`.

Run `npm install` once to link the workspaces and install everything. It creates `package-lock.json` (needed by CI).

`.gitignore`:
```
node_modules/
out/
.moylabs/
*.mp4
*.h264
coverage/
selection/
```

`packages/core/src/index.ts` and `packages/engine/src/index.ts`: `export {};`

`packages/cli/src/cli.ts`:
```ts
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const pkg = require('../package.json') as { version: string };

export interface CliIO { out(msg: string): void; err(msg: string): void }

const HELP = `moylabs ${pkg.version}
Usage: moylabs <command> [options]

Commands:
  render <project> [out.mp4]   render all scenes and audio to one MP4
  video  <page.html> <out.mp4> one page as an MP4
  stills <page.html> <outDir> <t...>  single frames as PNG or JPEG
  events <page.html> <out.json>       the page's window.EVENTS
  new    <folder>              create a sample project
  doctor                       check Node, Chrome, ffmpeg and ffprobe`;

export async function runCli(argv: string[], io: CliIO): Promise<number> {
  const [cmd] = argv;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { io.out(HELP); return 0; }
  if (cmd === '--version' || cmd === '-v') { io.out(pkg.version); return 0; }
  io.err(`Unknown command: ${cmd}`);
  return 1;
}
```

`packages/cli/src/bin.ts`:
```ts
#!/usr/bin/env node
import { runCli } from './cli';
const code = await runCli(process.argv.slice(2), { out: console.log, err: console.error });
process.exitCode = code;
```

`packages/cli/src/index.ts`: `export { runCli } from './cli';`

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/cli/test/cli.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck`
Expected: no errors.
```bash
git add package.json tsconfig.json vitest.config.ts vitest.integration.config.ts .gitignore packages
git commit -m "chore: scaffold npm workspace and cli skeleton"
```

---

## Task 2: Project schema and loader

**Files:**
- Create: `packages/core/src/project.ts`
- Create: `packages/core/src/errors.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/project.test.ts`

**Interfaces:**
- Consumes: none.
- Produces: `Project`, `AudioTrack`, `ProjectSchema`, `parseProject(input: unknown): Project`, `loadProject(filePath: string): Project`, `ProjectValidationError`.

- [ ] **Step 1: Write the failing test**

`packages/core/test/project.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { parseProject } from '../src/project';
import { ProjectValidationError } from '../src/errors';

describe('parseProject', () => {
  it('parses a minimal project and defaults audio', () => {
    const p = parseProject({ fps: 30, scenes: ['scenes/a.html'] });
    expect(p.fps).toBe(30);
    expect(p.scenes).toEqual(['scenes/a.html']);
    expect(p.audio).toEqual([]);
  });

  it('defaults audio start and volume', () => {
    const p = parseProject({ fps: 24, scenes: ['a.html'], audio: [{ file: 'm.wav' }] });
    expect(p.audio[0]).toEqual({ file: 'm.wav', start: 0, volume: 1 });
  });

  it('rejects a project with no scenes', () => {
    expect(() => parseProject({ fps: 30, scenes: [] })).toThrow(ProjectValidationError);
  });

  it('rejects a non-positive fps', () => {
    expect(() => parseProject({ fps: 0, scenes: ['a.html'] })).toThrow(ProjectValidationError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/core/test/project.test.ts`
Expected: FAIL — cannot resolve `../src/project`.

- [ ] **Step 3: Implement schema and loader**

`packages/core/src/errors.ts`
```ts
export class ProjectValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super('Invalid project.json:\n' + issues.join('\n'));
    this.name = 'ProjectValidationError';
  }
}

export class SceneNotFoundError extends Error {
  constructor(public readonly scenePath: string) {
    super(`Scene not found: ${scenePath}`);
    this.name = 'SceneNotFoundError';
  }
}

export class MissingAssetError extends Error {
  constructor(public readonly assetPath: string) {
    super(`Missing asset: ${assetPath}`);
    this.name = 'MissingAssetError';
  }
}
```

`packages/core/src/project.ts`
```ts
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { ProjectValidationError } from './errors';

export const AudioTrackSchema = z.object({
  file: z.string().min(1),
  start: z.number().min(0).default(0),
  volume: z.number().min(0).max(1).default(1)
});

export const ProjectSchema = z.object({
  fps: z.number().int().positive(),
  scenes: z.array(z.string().min(1)).min(1),
  audio: z.array(AudioTrackSchema).default([]),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  qp: z.number().int().min(0).max(51).optional(),
  codec: z.enum(['auto', 'h264', 'hevc', 'prores4444']).optional()
});

export type AudioTrack = z.infer<typeof AudioTrackSchema>;
export type Project = z.infer<typeof ProjectSchema>;

export function parseProject(input: unknown): Project {
  const result = ProjectSchema.safeParse(input);
  if (!result.success) {
    throw new ProjectValidationError(result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`));
  }
  return result.data;
}

export function loadProject(filePath: string): Project {
  return parseProject(JSON.parse(readFileSync(filePath, 'utf8')));
}
```

`packages/core/src/index.ts`
```ts
export * from './errors';
export * from './project';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/core/test/project.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/core
git commit -m "feat(core): validate and load project.json"
```

---

## Task 3: Resolve scene and audio paths

**Files:**
- Create: `packages/core/src/resolve.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/resolve.test.ts`

**Interfaces:**
- Consumes: `Project`, `SceneNotFoundError`, `MissingAssetError`.
- Produces: `type SceneKind = 'freeform' | 'model'`; `interface ResolvedScene { index: number; path: string; kind: SceneKind }`; `interface ResolvedAudio { file: string; start: number; volume: number }`; `resolveScenes(project: Project, projectDir: string): ResolvedScene[]`; `resolveAudio(project: Project, projectDir: string): ResolvedAudio[]`.

- [ ] **Step 1: Write the failing test**

`packages/core/test/resolve.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { resolveScenes, resolveAudio } from '../src/resolve';
import { parseProject } from '../src/project';
import { SceneNotFoundError, MissingAssetError } from '../src/errors';

function repo(files: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-'));
  for (const f of files) writeFileSync(join(dir, f), 'x');
  return dir;
}

describe('resolveScenes', () => {
  it('classifies html as freeform and .model.json as model', () => {
    const dir = repo(['a.html', 'b.model.json']);
    const p = parseProject({ fps: 30, scenes: ['a.html', 'b.model.json'] });
    const out = resolveScenes(p, dir);
    expect(out.map((s) => s.kind)).toEqual(['freeform', 'model']);
    expect(out[0]).toEqual({ index: 0, path: join(dir, 'a.html'), kind: 'freeform' });
  });

  it('throws SceneNotFoundError with the resolved path', () => {
    const dir = repo([]);
    const p = parseProject({ fps: 30, scenes: ['missing.html'] });
    expect(() => resolveScenes(p, dir)).toThrow(SceneNotFoundError);
    expect(() => resolveScenes(p, dir)).toThrow(join(dir, 'missing.html'));
  });
});

describe('resolveAudio', () => {
  it('resolves files and keeps timing', () => {
    const dir = repo(['m.wav']);
    const p = parseProject({ fps: 30, scenes: ['a.html'], audio: [{ file: 'm.wav', start: 2, volume: 0.5 }] });
    expect(resolveAudio(p, dir)).toEqual([{ file: join(dir, 'm.wav'), start: 2, volume: 0.5 }]);
  });

  it('throws MissingAssetError naming the resolved path', () => {
    const dir = repo([]);
    const p = parseProject({ fps: 30, scenes: ['a.html'], audio: [{ file: 'nope.wav' }] });
    expect(() => resolveAudio(p, dir)).toThrow(MissingAssetError);
    expect(() => resolveAudio(p, dir)).toThrow(join(dir, 'nope.wav'));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/core/test/resolve.test.ts`
Expected: FAIL — cannot resolve `../src/resolve`.

- [ ] **Step 3: Implement resolution**

`packages/core/src/resolve.ts`
```ts
import { existsSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import type { Project } from './project';
import { MissingAssetError, SceneNotFoundError } from './errors';

export type SceneKind = 'freeform' | 'model';
export interface ResolvedScene { index: number; path: string; kind: SceneKind }
export interface ResolvedAudio { file: string; start: number; volume: number }

const abs = (dir: string, file: string) => (isAbsolute(file) ? file : join(dir, file));

export function resolveScenes(project: Project, projectDir: string): ResolvedScene[] {
  return project.scenes.map((scene, index) => {
    const path = abs(projectDir, scene);
    if (!existsSync(path)) throw new SceneNotFoundError(path);
    return { index, path, kind: scene.endsWith('.model.json') ? 'model' : 'freeform' };
  });
}

export function resolveAudio(project: Project, projectDir: string): ResolvedAudio[] {
  return project.audio.map((track) => {
    const file = abs(projectDir, track.file);
    if (!existsSync(file)) throw new MissingAssetError(file);
    return { file, start: track.start, volume: track.volume };
  });
}
```

Add `export * from './resolve';` to `packages/core/src/index.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/core/test/resolve.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/core
git commit -m "feat(core): resolve scene and audio paths"
```

---

## Task 4: Static project server

**Files:**
- Create: `packages/engine/src/server.ts`
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/test/server.test.ts`

**Interfaces:**
- Consumes: none.
- Produces: `interface StaticServer { url: string; root: string; close(): Promise<void> }`; `startStaticServer(root: string, opts?: { port?: number }): Promise<StaticServer>`.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/server.test.ts`
```ts
import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { startStaticServer, type StaticServer } from '../src/server';

let server: StaticServer | undefined;
afterEach(async () => { await server?.close(); server = undefined; });

describe('startStaticServer', () => {
  it('serves files with a content type', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-'));
    writeFileSync(join(dir, 'scene.html'), '<h1>hi</h1>');
    server = await startStaticServer(dir, { port: 0 });
    const res = await fetch(`${server.url}/scene.html`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(await res.text()).toBe('<h1>hi</h1>');
  });

  it('returns 404 for a missing file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-'));
    server = await startStaticServer(dir, { port: 0 });
    expect((await fetch(`${server.url}/nope.html`)).status).toBe(404);
  });

  it('blocks path traversal', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moylabs-'));
    server = await startStaticServer(dir, { port: 0 });
    expect((await fetch(`${server.url}/..%2f..%2fpackage.json`)).status).toBe(404);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/engine/test/server.test.ts`
Expected: FAIL — cannot resolve `../src/server`.

- [ ] **Step 3: Implement the server**

`packages/engine/src/server.ts`
```ts
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';

export interface StaticServer { url: string; root: string; close(): Promise<void> }

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf'
};

export function startStaticServer(root: string, opts: { port?: number } = {}): Promise<StaticServer> {
  const base = resolve(root);
  const http = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    const target = resolve(base, '.' + pathname);
    if (target !== base && !target.startsWith(base + sep)) { res.writeHead(404); res.end(); return; }
    let stat;
    try { stat = statSync(target); } catch { res.writeHead(404); res.end(); return; }
    if (stat.isDirectory()) { res.writeHead(404); res.end(); return; }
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
      done({ url: `http://127.0.0.1:${port}`, root: base, close: () => new Promise<void>((r) => http.close(() => r())) });
    });
  });
}
```

Add `export * from './server';` to `packages/engine/src/index.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/engine/test/server.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/engine
git commit -m "feat(engine): add static project server"
```

---

## Task 5: Browser driver and scene handle

**Files:**
- Create: `packages/engine/src/errors.ts`
- Create: `packages/engine/src/browser.ts`
- Create: `packages/engine/src/runtime.ts`
- Modify: `packages/engine/src/index.ts`
- Create: `test/fixtures/hello.html`
- Create: `test/fixtures/never-ready.html`
- Test: `packages/engine/test/browser.int.test.ts`

**Interfaces:**
- Consumes: `startStaticServer`.
- Produces: `interface SceneEvent { name: string; t: number }`; `interface SceneHandle { page: Page; total: number; events: SceneEvent[]; width: number; height: number }`; `interface BrowserSession { page: Page; close(): Promise<void> }`; `launchChrome(opts?: { chromePath?: string }): Promise<BrowserSession>`; `openScene(session: BrowserSession, url: string, opts?: { timeoutMs?: number; scale?: number }): Promise<SceneHandle>`; `OddCanvasError`, `SceneLoadTimeoutError`.

- [ ] **Step 1: Write the failing test**

`test/fixtures/hello.html`
```html
<!doctype html><html><body style="margin:0"><canvas id="c" width="320" height="180"></canvas>
<script>
  window.TOTAL = 0.5;
  window.EVENTS = [{ name: 'tick', t: 0.25 }];
  window.ready = Promise.resolve();
  window.renderAt = (t) => {
    const ctx = document.getElementById('c').getContext('2d');
    ctx.fillStyle = t < 0.25 ? '#e11' : '#11e';
    ctx.fillRect(0, 0, 320, 180);
  };
</script></body></html>
```

`test/fixtures/never-ready.html`
```html
<!doctype html><html><body><canvas id="c" width="320" height="180"></canvas>
<script>window.TOTAL = 1; window.renderAt = () => {}; window.ready = new Promise(() => {});</script>
</body></html>
```

`packages/engine/test/browser.int.test.ts`
```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { startStaticServer, type StaticServer } from '../src/server';
import { launchChrome, openScene, type BrowserSession } from '../src/browser';
import { OddCanvasError, SceneLoadTimeoutError } from '../src/errors';

let server: StaticServer;
let session: BrowserSession;

beforeAll(async () => {
  server = await startStaticServer(resolve(import.meta.dirname, '../../../test/fixtures'), { port: 0 });
  session = await launchChrome();
});
afterAll(async () => { await session?.close(); await server?.close(); });

describe('openScene', () => {
  it('reads TOTAL, EVENTS and canvas size', async () => {
    const scene = await openScene(session, `${server.url}/hello.html`);
    expect(scene.total).toBe(0.5);
    expect(scene.events).toEqual([{ name: 'tick', t: 0.25 }]);
    expect(scene.width).toBe(320);
    expect(scene.height).toBe(180);
  });

  it('times out when window.ready never resolves', async () => {
    await expect(openScene(session, `${server.url}/never-ready.html`, { timeoutMs: 300 })).rejects.toBeInstanceOf(SceneLoadTimeoutError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx playwright install chromium` (once), then `npm run test:int -- packages/engine/test/browser.int.test.ts`
Expected: FAIL — cannot resolve `../src/browser`.

- [ ] **Step 3: Implement errors, runtime marker, and browser driver**

`packages/engine/src/errors.ts`
```ts
export class OddCanvasError extends Error {
  constructor(public readonly width: number, public readonly height: number) {
    super(`Canvas must have even width and height, got ${width}x${height}`);
    this.name = 'OddCanvasError';
  }
}
export class SceneLoadTimeoutError extends Error {
  constructor(public readonly url: string) {
    super(`Scene did not become ready in time: ${url}`);
    this.name = 'SceneLoadTimeoutError';
  }
}
export class FrameRenderError extends Error {
  constructor(public readonly frame: number, public readonly detail: string) {
    super(`renderAt failed at frame ${frame}: ${detail}`);
    this.name = 'FrameRenderError';
  }
}
export class MissingBinaryError extends Error {
  constructor(public readonly binary: string, public readonly hint: string) {
    super(`${binary} not found. ${hint}`);
    this.name = 'MissingBinaryError';
  }
}
```

`packages/engine/src/runtime.ts`
```ts
import type { Page } from 'playwright';
import { FrameRenderError } from './errors';

export const RUNTIME_SCRIPT = `
window.__moylabs = {
  async renderFrame(t) {
    try { await window.renderAt(t); return { ok: true }; }
    catch (e) { return { ok: false, error: String((e && e.stack) || e) }; }
  }
};`;

export async function renderFrame(page: Page, t: number): Promise<void> {
  const result = await page.evaluate((time) => window.__moylabs.renderFrame(time), t) as { ok: boolean; error?: string };
  if (!result.ok) throw new FrameRenderError(Math.round(t * 1000), result.error ?? 'unknown error');
}
```

`packages/engine/src/browser.ts`
```ts
import { chromium, type Browser, type Page } from 'playwright';
import { OddCanvasError, SceneLoadTimeoutError, MissingBinaryError } from './errors';
import { RUNTIME_SCRIPT } from './runtime';

export interface SceneEvent { name: string; t: number }
export interface SceneHandle { page: Page; total: number; events: SceneEvent[]; width: number; height: number }
export interface BrowserSession { page: Page; close(): Promise<void> }

export async function launchChrome(opts: { chromePath?: string } = {}): Promise<BrowserSession> {
  try {
    const browser: Browser = await chromium.launch({ executablePath: opts.chromePath, args: ['--enable-gpu', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage();
    return { page, close: () => browser.close() };
  } catch (error) {
    const message = String((error as Error).message ?? error);
    if (/Executable doesn't exist|ENOENT|not found/i.test(message)) {
      throw new MissingBinaryError('chrome', 'Install Chrome/Chromium or run `npx playwright install chromium`.');
    }
    throw error;
  }
}

export async function openScene(session: BrowserSession, url: string, opts: { timeoutMs?: number; scale?: number } = {}): Promise<SceneHandle> {
  const timeoutMs = opts.timeoutMs ?? 30000;
  const page = session.page;
  page.setDefaultTimeout(timeoutMs);
  await page.addInitScript(RUNTIME_SCRIPT);
  const full = opts.scale ? `${url}${url.includes('?') ? '&' : '?'}scale=${opts.scale}` : url;
  try {
    await page.goto(full, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => 'TOTAL' in window && 'renderAt' in window, undefined, { timeout: timeoutMs });
    await page.evaluate(async () => { const ready = (window as any).ready; if (ready) await ready; });
  } catch {
    throw new SceneLoadTimeoutError(full);
  }
  const info = await page.evaluate(() => {
    const canvas = document.getElementById('c') as HTMLCanvasElement | null;
    return {
      total: Number((window as any).TOTAL),
      events: ((window as any).EVENTS ?? []) as { name: string; t: number }[],
      width: canvas?.width ?? 0,
      height: canvas?.height ?? 0
    };
  });
  if (!info.width || !info.height) throw new OddCanvasError(info.width, info.height);
  if (info.width % 2 !== 0 || info.height % 2 !== 0) throw new OddCanvasError(info.width, info.height);
  return { page, total: info.total, events: info.events, width: info.width, height: info.height };
}
```

Add to `packages/engine/src/index.ts`: `export * from './errors'; export * from './runtime'; export * from './browser';`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:int -- packages/engine/test/browser.int.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/engine test/fixtures
git commit -m "feat(engine): drive a scene page in headless chrome"
```

---

## Task 6: Frame rendering through the runtime

**Files:**
- Modify: `packages/engine/src/runtime.ts`
- Test: `packages/engine/test/runtime.int.test.ts`

**Interfaces:**
- Consumes: `openScene`, `startStaticServer`.
- Produces: `renderFrame(page: Page, t: number): Promise<void>` (already exported), now verified against real pages.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/runtime.int.test.ts`
```ts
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
afterAll(async () => { await session?.close(); await server?.close(); });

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
    await expect(renderFrame(scene.page, 0.3)).rejects.toBeInstanceOf(FrameRenderError);
  });
});
```

Add `test/fixtures/throws.html`:
```html
<!doctype html><html><body><canvas id="c" width="320" height="180"></canvas>
<script>
  window.TOTAL = 1; window.ready = Promise.resolve();
  window.renderAt = (t) => { if (t > 0.2) throw new Error('boom at ' + t); };
</script></body></html>
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:int -- packages/engine/test/runtime.int.test.ts`
Expected: FAIL on the throws case (runtime currently returns ok, or error shape mismatch) — confirm the red first.

- [ ] **Step 3: Make `renderFrame` carry the frame index and page error**

Update `renderFrame` so the thrown `FrameRenderError` frame index is the rendered frame number from an explicit argument:
```ts
export async function renderFrame(page: Page, t: number, frame = Math.round(t * 30)): Promise<void> {
  const result = await page.evaluate((time) => window.__moylabs.renderFrame(time), t) as { ok: boolean; error?: string };
  if (!result.ok) throw new FrameRenderError(frame, result.error ?? 'unknown error');
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:int -- packages/engine/test/runtime.int.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/engine test/fixtures
git commit -m "feat(engine): render frames and surface page errors"
```

---

## Task 7: In-page WebCodecs H.264 encoder

**Files:**
- Create: `packages/engine/src/encode.ts`
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/test/encode.int.test.ts`

**Interfaces:**
- Consumes: `SceneHandle`, `renderFrame`.
- Produces: `interface EncodeOptions { fps: number; bitrate?: number }`; `interface EncodedVideo { codec: 'h264'; width: number; height: number; fps: number; frames: number; data: Uint8Array }`; `encodeSceneToH264(scene: SceneHandle, opts: EncodeOptions): Promise<EncodedVideo>`.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/encode.int.test.ts`
```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { startStaticServer, type StaticServer } from '../src/server';
import { launchChrome, openScene, type BrowserSession } from '../src/browser';
import { encodeSceneToH264 } from '../src/encode';

let server: StaticServer;
let session: BrowserSession;
beforeAll(async () => {
  server = await startStaticServer(resolve(import.meta.dirname, '../../../test/fixtures'), { port: 0 });
  session = await launchChrome();
});
afterAll(async () => { await session?.close(); await server?.close(); });

describe('encodeSceneToH264', () => {
  it('encodes every frame as annex-b h264', async () => {
    const scene = await openScene(session, `${server.url}/hello.html`);
    const video = await encodeSceneToH264(scene, { fps: 30 });
    expect(video.frames).toBe(15);
    expect(video.width).toBe(320);
    expect(video.height).toBe(180);
    expect(video.data.length).toBeGreaterThan(100);
    const hasStartCode = (() => {
      for (let i = 0; i < Math.min(video.data.length - 3, 64); i++) {
        if (video.data[i] === 0 && video.data[i + 1] === 0 && video.data[i + 2] === 0 && video.data[i + 3] === 1) return true;
      }
      return false;
    })();
    expect(hasStartCode).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:int -- packages/engine/test/encode.int.test.ts`
Expected: FAIL — cannot resolve `../src/encode`.

- [ ] **Step 3: Implement the encoder**

`packages/engine/src/encode.ts`
```ts
import type { SceneHandle } from './browser';
import { renderFrame } from './runtime';

export interface EncodeOptions { fps: number; bitrate?: number }
export interface EncodedVideo { codec: 'h264'; width: number; height: number; fps: number; frames: number; data: Uint8Array }

export async function encodeSceneToH264(scene: SceneHandle, opts: EncodeOptions): Promise<EncodedVideo> {
  const frames = Math.max(1, Math.round(scene.total * opts.fps));
  const base64Chunks = await scene.page.evaluate(async ({ frames, fps, bitrate }) => {
    const canvas = document.getElementById('c') as HTMLCanvasElement;
    const toBase64 = (buf: Uint8Array) => {
      let binary = '';
      for (let i = 0; i < buf.length; i += 0x8000) binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return btoa(binary);
    };
    const out: string[] = [];
    const encoder = new VideoEncoder({
      output: (chunk) => {
        const buf = new Uint8Array(chunk.byteLength);
        chunk.copyTo(buf);
        out.push(toBase64(buf));
      },
      error: (e) => { throw e; }
    });
    encoder.configure({
      codec: 'avc1.42001f',
      width: canvas.width,
      height: canvas.height,
      bitrate: bitrate ?? 6_000_000,
      framerate: fps,
      avc: { format: 'annexb' }
    });
    for (let i = 0; i < frames; i++) {
      const r = await (window as any).__moylabs.renderFrame(i / fps);
      if (!r.ok) throw new Error(r.error);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i / fps) * 1e6), duration: Math.round(1e6 / fps) });
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      if (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 0));
    }
    await encoder.flush();
    encoder.close();
    return out;
  }, { frames, fps: opts.fps, bitrate: opts.bitrate });

  const chunks = base64Chunks.map((b) => Buffer.from(b, 'base64'));
  const data = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) { data.set(c, offset); offset += c.length; }
  return { codec: 'h264', width: scene.width, height: scene.height, fps: opts.fps, frames, data };
}
```

Note: the page runtime already renders; `encodeSceneToH264` must not double-render. It uses `__moylabs.renderFrame` directly inside the page loop. Export from `packages/engine/src/index.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:int -- packages/engine/test/encode.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/engine
git commit -m "feat(engine): encode scene frames with webcodecs"
```

---

## Task 8: ffmpeg muxer and probe

**Files:**
- Create: `packages/engine/src/ffmpeg.ts`
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/test/ffmpeg.test.ts`

**Interfaces:**
- Consumes: `EncodedVideo`, `ResolvedAudio`.
- Produces:
  - `buildMuxArgs(input: { width: number; height: number; fps: number }, audio: { file: string; start: number; volume: number }[], out: string): string[]`
  - `muxH264(video: EncodedVideo, audio: { file: string; start: number; volume: number }[], out: string): Promise<void>`
  - `muxVideoWithAudio(videoPath: string, audio: { file: string; start: number; volume: number }[], out: string): Promise<void>`
  - `concatParts(parts: string[], out: string): Promise<void>`
  - `probe(file: string): Promise<{ codec: string; width: number; height: number; frames: number; hasAudio: boolean }>`

- [ ] **Step 1: Write the failing test**

`packages/engine/test/ffmpeg.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { buildMuxArgs } from '../src/ffmpeg';

describe('buildMuxArgs', () => {
  it('reads raw h264 from stdin and tags bt709', () => {
    const args = buildMuxArgs({ width: 320, height: 180, fps: 30 }, [], 'out.mp4');
    expect(args).toContain('-f');
    expect(args[args.indexOf('-f') + 1]).toBe('h264');
    expect(args).toContain('bt709');
    expect(args).toContain('pipe:0');
  });

  it('adds delay, volume and amix when audio is present', () => {
    const args = buildMuxArgs({ width: 320, height: 180, fps: 30 }, [{ file: 'm.wav', start: 2, volume: 0.5 }], 'out.mp4');
    const filter = args[args.indexOf('-filter_complex') + 1];
    expect(filter).toContain('adelay=2000|2000');
    expect(filter).toContain('volume=0.5');
    expect(filter).toContain('amix=inputs=1');
  });

  it('maps only video when there is no audio', () => {
    const args = buildMuxArgs({ width: 320, height: 180, fps: 30 }, [], 'out.mp4');
    expect(args).toContain('0:v');
    expect(args).not.toContain('-filter_complex');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/engine/test/ffmpeg.test.ts`
Expected: FAIL — cannot resolve `../src/ffmpeg`.

- [ ] **Step 3: Implement the muxer**

`packages/engine/src/ffmpeg.ts`
```ts
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EncodedVideo } from './encode';
import { MissingBinaryError } from './errors';

interface Audio { file: string; start: number; volume: number }
const FFMPEG_HINT = 'Install ffmpeg and ensure it is on PATH, or run `moylabs doctor`.';

export function buildMuxArgs(input: { width: number; height: number; fps: number }, audio: Audio[], out: string): string[] {
  const args = ['-y', '-f', 'h264', '-framerate', String(input.fps), '-i', 'pipe:0'];
  for (const track of audio) args.push('-i', track.file);
  args.push('-map', '0:v');
  if (audio.length > 0) {
    const filters = audio.map((track, i) => `[${i + 1}:a]adelay=${Math.round(track.start * 1000)}|${Math.round(track.start * 1000)},volume=${track.volume}[a${i}]`);
    const mix = audio.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${audio.length}:normalize=0[aout]`;
    args.push('-filter_complex', [...filters, mix].join(';'), '-map', '[aout]', '-c:a', 'aac', '-b:a', '320k');
  }
  args.push('-c:v', 'copy', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', out);
  return args;
}

function run(binary: string, args: string[], stdin?: Uint8Array): Promise<void> {
  return new Promise((done, fail) => {
    const child = spawn(binary, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += String(d); });
    child.on('error', (e: NodeJS.ErrnoException) => {
      if (e.code === 'ENOENT') fail(new MissingBinaryError(binary, FFMPEG_HINT));
      else fail(e);
    });
    child.on('close', (code) => code === 0 ? done() : fail(new Error(`${binary} exited ${code}: ${stderr.slice(-2000)}`)));
    if (stdin) child.stdin.end(stdin); else child.stdin.end();
  });
}

export async function muxH264(video: EncodedVideo, audio: Audio[], out: string): Promise<void> {
  await run('ffmpeg', buildMuxArgs(video, audio, out), video.data);
}

export async function muxVideoWithAudio(videoPath: string, audio: Audio[], out: string): Promise<void> {
  const args = ['-y', '-i', videoPath];
  for (const track of audio) args.push('-i', track.file);
  args.push('-map', '0:v');
  if (audio.length > 0) {
    const filters = audio.map((track, i) => `[${i + 1}:a]adelay=${Math.round(track.start * 1000)}|${Math.round(track.start * 1000)},volume=${track.volume}[a${i}]`);
    args.push('-filter_complex', [...filters, audio.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${audio.length}:normalize=0[aout]`].join(';'), '-map', '[aout]', '-c:a', 'aac', '-b:a', '320k');
  }
  args.push('-c:v', 'copy', out);
  await run('ffmpeg', args);
}

export async function concatParts(parts: string[], out: string): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-concat-'));
  const list = join(dir, 'list.txt');
  writeFileSync(list, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
  await run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', out]);
}

export async function probe(file: string): Promise<{ codec: string; width: number; height: number; frames: number; hasAudio: boolean }> {
  const args = ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,nb_frames', '-of', 'json', file];
  const json = await new Promise<string>((done, fail) => {
    const child = spawn('ffprobe', args);
    let out = '';
    child.stdout.on('data', (d) => { out += String(d); });
    child.on('error', (e: NodeJS.ErrnoException) => e.code === 'ENOENT' ? fail(new MissingBinaryError('ffprobe', FFMPEG_HINT)) : fail(e));
    child.on('close', (code) => code === 0 ? done(out) : fail(new Error(`ffprobe exited ${code}`)));
  });
  const parsed = JSON.parse(json) as { streams: { codec_type: string; codec_name?: string; width?: number; height?: number; nb_frames?: string }[] };
  const v = parsed.streams.find((s) => s.codec_type === 'video');
  return { codec: v?.codec_name ?? '', width: v?.width ?? 0, height: v?.height ?? 0, frames: Number(v?.nb_frames ?? 0), hasAudio: parsed.streams.some((s) => s.codec_type === 'audio') };
}
```

Export from `packages/engine/src/index.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/engine/test/ffmpeg.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/engine
git commit -m "feat(engine): mux h264 and audio with ffmpeg"
```

---

## Task 9: `video` command (one page → MP4)

**Files:**
- Create: `packages/cli/src/commands/video.ts`
- Modify: `packages/cli/src/cli.ts`
- Test: `packages/cli/test/video.int.test.ts`

**Interfaces:**
- Consumes: `startStaticServer`, `launchChrome`, `openScene`, `encodeSceneToH264`, `muxH264`, `probe`.
- Produces: `interface VideoArgs { page: string; out: string; fps?: number; scale?: number; audio?: string; chromePath?: string }`; `videoCommand(args: VideoArgs, io: CliIO): Promise<string>`.

- [ ] **Step 1: Write the failing test**

`packages/cli/test/video.int.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { videoCommand } from '../src/commands/video';
import { probe } from '@moylabs/engine';

const io = { out: () => {}, err: () => {} };

describe('videoCommand', () => {
  it('renders a page to an mp4', async () => {
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-v-')), 'out.mp4');
    const page = resolve(import.meta.dirname, '../../../test/fixtures/hello.html');
    await videoCommand({ page, out, fps: 30, scale: 1 }, io);
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.width).toBe(320);
    expect(info.height).toBe(180);
    expect(info.frames).toBe(15);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:int -- packages/cli/test/video.int.test.ts`
Expected: FAIL — cannot resolve `../src/commands/video`.

- [ ] **Step 3: Implement the command and wire it**

`packages/cli/src/commands/video.ts`
```ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { startStaticServer, launchChrome, openScene, encodeSceneToH264, muxH264 } from '@moylabs/engine';
import type { CliIO } from '../cli';

export interface VideoArgs { page: string; out: string; fps?: number; scale?: number; audio?: string; chromePath?: string }

export async function videoCommand(args: VideoArgs, io: CliIO): Promise<string> {
  const page = resolve(args.page);
  const fps = args.fps ?? 24;
  const server = await startStaticServer(dirname(page), { port: 0 });
  const session = await launchChrome({ chromePath: args.chromePath });
  try {
    const scene = await openScene(session, `${server.url}/${page.split(/[\\/]/).pop()}`, { scale: args.scale });
    io.out(`Rendering ${page} (${scene.width}x${scene.height}, ${fps} fps)`);
    const video = await encodeSceneToH264(scene, { fps });
    const audio = args.audio ? [{ file: resolve(args.audio), start: 0, volume: 1 }] : [];
    await muxH264(video, audio, resolve(args.out));
    io.out(`Wrote ${resolve(args.out)}`);
    return resolve(args.out);
  } finally {
    await session.close();
    await server.close();
  }
}
```

Wire into `runCli` by adding a `video` branch that builds `VideoArgs` from positional/flag args. Keep `runCli` dependency-free; use a tiny manual parser for M1:
```ts
if (cmd === 'video') {
  const [page, out] = argv.slice(1);
  if (!page || !out) { io.err('usage: moylabs video <page.html> <out.mp4>'); return 1; }
  await videoCommand({ page, out, fps: Number(flag('--fps') ?? 24), scale: Number(flag('--scale') ?? 2) }, io);
  return 0;
}
```
Add a `flag(name: string): string | undefined` helper over `argv`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:int -- packages/cli/test/video.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli
git commit -m "feat(cli): render a single page to mp4"
```

---

## Task 10: `stills` command

**Files:**
- Create: `packages/cli/src/commands/stills.ts`
- Modify: `packages/cli/src/cli.ts`
- Test: `packages/cli/test/stills.int.test.ts`

**Interfaces:**
- Consumes: `startStaticServer`, `launchChrome`, `openScene`, `renderFrame`.
- Produces: `stillsCommand(args: { page: string; outDir: string; times: number[]; format?: 'png' | 'jpg'; scale?: number; chromePath?: string }, io: CliIO): Promise<string[]>`.

- [ ] **Step 1: Write the failing test**

`packages/cli/test/stills.int.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { stillsCommand } from '../src/commands/stills';

const io = { out: () => {}, err: () => {} };

describe('stillsCommand', () => {
  it('writes one png per time', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'moylabs-s-'));
    const page = resolve(import.meta.dirname, '../../../test/fixtures/hello.html');
    const files = await stillsCommand({ page, outDir, times: [0.1, 0.4], format: 'png', scale: 1 }, io);
    expect(files.length).toBe(2);
    for (const f of files) {
      expect(existsSync(f)).toBe(true);
      expect(readFileSync(f).subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:int -- packages/cli/test/stills.int.test.ts`
Expected: FAIL — cannot resolve `../src/commands/stills`.

- [ ] **Step 3: Implement the command**

`packages/cli/src/commands/stills.ts`
```ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { startStaticServer, launchChrome, openScene } from '@moylabs/engine';
import type { CliIO } from '../cli';

export async function stillsCommand(args: { page: string; outDir: string; times: number[]; format?: 'png' | 'jpg'; scale?: number; chromePath?: string }, io: CliIO): Promise<string[]> {
  const page = resolve(args.page);
  const outDir = resolve(args.outDir);
  mkdirSync(outDir, { recursive: true });
  const server = await startStaticServer(dirname(page), { port: 0 });
  const session = await launchChrome({ chromePath: args.chromePath });
  const files: string[] = [];
  try {
    const scene = await openScene(session, `${server.url}/${page.split(/[\\/]/).pop()}`, { scale: args.scale });
    for (const t of args.times) {
      await scene.page.evaluate(async (time) => { const r = await (window as any).__moylabs.renderFrame(time); if (!r.ok) throw new Error(r.error); }, t);
      const dataUrl = await scene.page.evaluate((fmt) => (document.getElementById('c') as HTMLCanvasElement).toDataURL(fmt === 'jpg' ? 'image/jpeg' : 'image/png'), args.format ?? 'png');
      const file = join(outDir, `${t.toFixed(2)}.${args.format ?? 'png'}`);
      writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
      files.push(file);
      io.out(`Wrote ${file}`);
    }
    return files;
  } finally {
    await session.close();
    await server.close();
  }
}
```

Wire `stills` into `runCli` similar to `video`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:int -- packages/cli/test/stills.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli
git commit -m "feat(cli): export stills as png"
```

---

## Task 11: `events` command

**Files:**
- Create: `packages/cli/src/commands/events.ts`
- Modify: `packages/cli/src/cli.ts`
- Test: `packages/cli/test/events.int.test.ts`

**Interfaces:**
- Consumes: `startStaticServer`, `launchChrome`, `openScene`.
- Produces: `eventsCommand(args: { page: string; out: string; chromePath?: string }, io: CliIO): Promise<string>`.

- [ ] **Step 1: Write the failing test**

`packages/cli/test/events.int.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { eventsCommand } from '../src/commands/events';

describe('eventsCommand', () => {
  it('writes window.EVENTS as json', async () => {
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-e-')), 'events.json');
    const page = resolve(import.meta.dirname, '../../../test/fixtures/hello.html');
    await eventsCommand({ page, out }, { out: () => {}, err: () => {} });
    expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual([{ name: 'tick', t: 0.25 }]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:int -- packages/cli/test/events.int.test.ts`
Expected: FAIL — cannot resolve `../src/commands/events`.

- [ ] **Step 3: Implement the command**

`packages/cli/src/commands/events.ts`
```ts
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { startStaticServer, launchChrome, openScene } from '@moylabs/engine';
import type { CliIO } from '../cli';

export async function eventsCommand(args: { page: string; out: string; chromePath?: string }, io: CliIO): Promise<string> {
  const page = resolve(args.page);
  const server = await startStaticServer(dirname(page), { port: 0 });
  const session = await launchChrome({ chromePath: args.chromePath });
  try {
    const scene = await openScene(session, `${server.url}/${page.split(/[\\/]/).pop()}`);
    writeFileSync(resolve(args.out), JSON.stringify(scene.events, null, 2));
    io.out(`Wrote ${resolve(args.out)}`);
    return resolve(args.out);
  } finally {
    await session.close();
    await server.close();
  }
}
```

Wire `events` into `runCli`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:int -- packages/cli/test/events.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli
git commit -m "feat(cli): dump scene events"
```

---

## Task 12: `render` command (project → MP4)

**Files:**
- Create: `packages/cli/src/commands/render.ts`
- Modify: `packages/cli/src/cli.ts`
- Create: `example/project.json`, `example/scenes/01-title.html`, `example/scenes/02-outro.html`, `example/audio/click.wav` (generate a tiny silent WAV in the task)
- Test: `packages/cli/test/render.int.test.ts`

**Interfaces:**
- Consumes: `loadProject`, `resolveScenes`, `resolveAudio`; `startStaticServer`, `launchChrome`, `openScene`, `encodeSceneToH264`, `muxH264`, `muxVideoWithAudio`, `concatParts`, `probe`.
- Produces: `renderCommand(args: { project: string; out?: string; scale?: number; chromePath?: string }, io: CliIO): Promise<string>`.

- [ ] **Step 1: Write the failing test**

`packages/cli/test/render.int.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { renderCommand } from '../src/commands/render';
import { probe } from '@moylabs/engine';

describe('renderCommand', () => {
  it('renders all scenes with audio into one mp4', async () => {
    const project = resolve(import.meta.dirname, '../../../example');
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-r-')), 'demo.mp4');
    await renderCommand({ project, out, scale: 1 }, { out: () => {}, err: () => {} });
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.width).toBe(320);
    expect(info.height).toBe(180);
    expect(info.frames).toBe(30);
    expect(info.hasAudio).toBe(true);
  });
});
```

Create `example/project.json` with two half-second scenes at `fps: 30` and one audio track, and scenes that render 320x180. Generate `example/audio/click.wav` with a short silent PCM WAV (script in Step 3).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:int -- packages/cli/test/render.int.test.ts`
Expected: FAIL — cannot resolve `../src/commands/render`.

- [ ] **Step 3: Implement the command and example**

Generate the WAV (one-time, checked in):
```powershell
$path = "example\audio\click.wav"; New-Item -ItemType Directory -Force -Path (Split-Path $path) | Out-Null
$rate = 44100; $samples = 2205  # 0.05s
$data = New-Object byte[] ($samples * 2)
$bytes = [System.BitConverter]::GetBytes([int]$rate) + [System.BitConverter]::GetBytes([int]($rate*2)) + [System.BitConverter]::GetBytes([int]16) + [System.BitConverter]::GetBytes([int]2) + [System.BitConverter]::GetBytes([int]($samples*2))
$header = [Text.Encoding]::ASCII.GetBytes("RIFF") + [System.BitConverter]::GetBytes([int](36 + $samples*2)) + [Text.Encoding]::ASCII.GetBytes("WAVEfmt ") + $bytes + [Text.Encoding]::ASCII.GetBytes("data") + [System.BitConverter]::GetBytes([int]($samples*2))
[IO.File]::WriteAllBytes($path, $header + $data)
```

`packages/cli/src/commands/render.ts`
```ts
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadProject, resolveScenes, resolveAudio } from '@moylabs/core';
import { startStaticServer, launchChrome, openScene, encodeSceneToH264, muxH264, muxVideoWithAudio, concatParts } from '@moylabs/engine';
import type { CliIO } from '../cli';

export async function renderCommand(args: { project: string; out?: string; scale?: number; chromePath?: string }, io: CliIO): Promise<string> {
  const projectPath = resolve(args.project);
  const projectDir = dirname(projectPath);
  const project = loadProject(projectPath);
  const scenes = resolveScenes(project, projectDir);
  const audio = resolveAudio(project, projectDir);
  const out = args.out ? resolve(args.out) : join(projectDir, 'out', 'video.mp4');
  mkdirSync(dirname(out), { recursive: true });
  const parts: string[] = [];
  const server = await startStaticServer(projectDir, { port: 0 });
  const session = await launchChrome({ chromePath: args.chromePath });
  try {
    for (const scene of scenes) {
      const url = `${server.url}/${scene.path.slice(projectDir.length + 1).split(/[\\/]/).map(encodeURIComponent).join('/')}`;
      io.out(`Scene ${scene.index + 1}/${scenes.length}: ${scene.path}`);
      const handle = await openScene(session, url, { scale: args.scale });
      const video = await encodeSceneToH264(handle, { fps: project.fps });
      const part = join(projectDir, '.moylabs', 'parts', `scene-${scene.index + 1}.mp4`);
      mkdirSync(dirname(part), { recursive: true });
      await muxH264(video, [], part);
      parts.push(part);
    }
  } finally {
    await session.close();
    await server.close();
  }
  if (parts.length === 1) {
    await muxVideoWithAudio(parts[0], audio, out);
  } else {
    const joined = join(projectDir, '.moylabs', 'joined.mp4');
    await concatParts(parts, joined);
    await muxVideoWithAudio(joined, audio, out);
  }
  io.out(`Wrote ${out}`);
  return out;
}
```

Wire `render` into `runCli`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:int -- packages/cli/test/render.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli example
git commit -m "feat(cli): render a project to mp4 with audio"
```

---

## Task 13: `new` and `doctor`

**Files:**
- Create: `packages/cli/src/commands/new.ts`
- Create: `packages/cli/src/commands/doctor.ts`
- Modify: `packages/cli/src/cli.ts`
- Test: `packages/cli/test/new-doctor.test.ts`

**Interfaces:**
- Consumes: `MissingBinaryError` (engine).
- Produces: `newCommand(args: { folder: string }, io: CliIO): Promise<string>`; `interface DoctorReport { node: { ok: boolean; version: string }; chrome: { ok: boolean; path: string }; ffmpeg: { ok: boolean; version: string }; ffprobe: { ok: boolean; version: string } }`; `doctorCommand(io: CliIO, probeDeps?): Promise<DoctorReport>`; `doctorCommand` returns exit code 1 when any required tool is missing.

- [ ] **Step 1: Write the failing test**

`packages/cli/test/new-doctor.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { newCommand } from '../src/commands/new';
import { doctorCommand } from '../src/commands/doctor';

const io = { out: () => {}, err: () => {} };

describe('newCommand', () => {
  it('copies the example project into a folder', async () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'moylabs-n-')), 'demo');
    await newCommand({ folder: dir }, io);
    expect(existsSync(join(dir, 'project.json'))).toBe(true);
    expect(existsSync(join(dir, 'scenes'))).toBe(true);
  });
});

describe('doctorCommand', () => {
  it('reports missing binaries without throwing', async () => {
    const report = await doctorCommand(io, {
      version: async () => 'v24.0.0',
      findChrome: async () => '',
      which: async (b: string) => (b === 'ffmpeg' ? '8.0' : '')
    });
    expect(report.node.ok).toBe(true);
    expect(report.ffmpeg.ok).toBe(true);
    expect(report.ffprobe.ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/cli/test/new-doctor.test.ts`
Expected: FAIL — cannot resolve the command modules.

- [ ] **Step 3: Implement both commands**

`newCommand` copies `example/` (resolved from the repo root via `new URL('../../../../example/', import.meta.url)`) into the target and prints next steps.

`doctorCommand` takes an injectable deps object (as in the test) and defaults to real checks: `node --version`, `ffmpeg -version` (first line), `ffprobe -version`, and Chrome discovery (`CHROME` env, then platform paths, then `playwright` executable). Print a table; return the report. `runCli` returns 0 if all required are ok, else 1.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/cli/test/new-doctor.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli
git commit -m "feat(cli): add new and doctor"
```

---

## Task 14: Failure-mode tests and determinism

**Files:**
- Create: `test/fixtures/odd.html`
- Create: `test/fixtures/needs-audio/project.json`, `test/fixtures/needs-audio/scenes/a.html`
- Create: `test/fixtures/large.html` (1920x1080, `TOTAL = 2`)
- Test: `packages/engine/test/failures.int.test.ts`
- Test: `packages/core/test/audio-missing.test.ts`
- Test: `packages/engine/test/determinism.int.test.ts`
- Test: `packages/engine/test/long-scene.int.test.ts`

**Interfaces:**
- Consumes: everything from Tasks 2–8.
- Produces: regression coverage for Review Focus items 1, 2, 3, 4, 5, 6.

- [ ] **Step 1: Write the failing tests**

`packages/engine/test/failures.int.test.ts` (odd canvas → `OddCanvasError`; throws fixture → `FrameRenderError` with a frame number; never-ready → `SceneLoadTimeoutError`; bad chrome path → `MissingBinaryError` or a clear launch error).

`packages/core/test/audio-missing.test.ts` (project references `nope.wav` → `MissingAssetError` with resolved path).

`packages/engine/test/determinism.int.test.ts` (`hello.html`, encode two independent runs at 0.1s via `renderFrame` + screenshot; assert identical PNG buffers).

`packages/engine/test/long-scene.int.test.ts` (a 1080p, 2-second fixture; `encodeSceneToH264` completes within the 60 s test timeout and returns a non-empty `data` buffer — the chunked/backpressure path must not exhaust memory).

- [ ] **Step 2: Run to verify they fail**

Run: `npm run test:int -- packages/engine/test/failures.int.test.ts packages/engine/test/determinism.int.test.ts` and `npm test`
Expected: FAIL where fixtures/assertions are missing.

- [ ] **Step 3: Add fixtures and tighten errors**

Add the fixtures. Ensure `openScene` throws `OddCanvasError` before encode; `renderFrame` throws `FrameRenderError` carrying the frame index; `launchChrome` wraps a bad `executablePath` in `MissingBinaryError('chrome', ...)`; `openScene` maps timeouts to `SceneLoadTimeoutError`.

- [ ] **Step 4: Run to verify they pass**

Run: `npm test` and `npm run test:int`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add test packages
git commit -m "test: cover failure modes and determinism"
```

---

## Task 15: CI, docs, and M1 acceptance

**Files:**
- Create: `.github/workflows/ci.yml`
- Create: `AGENTS.md`
- Create: `README.md`
- Create: `CONTRIBUTING.md`

**Interfaces:**
- Consumes: all prior tasks.
- Produces: a green pipeline on ubuntu/windows/macos and the repo's working instructions.

- [ ] **Step 1: Write the CI workflow**

`.github/workflows/ci.yml` runs on `push` and `pull_request`, matrix `os: [ubuntu-latest, windows-latest, macos-latest]`, Node 24, `npm ci`, `npx playwright install --with-deps chromium`, `npm run typecheck`, `npm test`, `npm run test:int`. Ubuntu installs ffmpeg via apt; macOS via brew; Windows via `choco install ffmpeg`.

- [ ] **Step 2: Verify the workflow is syntactically valid**

Run: `npx --yes yaml-lint .github/workflows/ci.yml` (or paste into a YAML validator).
Expected: valid YAML.

- [ ] **Step 3: Write `AGENTS.md` and `README.md`**

`AGENTS.md`: repo conventions, the frozen page contract, dev commands (`npm run moylabs -- ...`, `npm test`, `npm run test:int`), and the rule that each milestone plan must be followed task-by-task. `README.md`: install placeholder, quick start (`npm run moylabs -- new demo`, `npm run moylabs -- render demo/project.json`), and a pointer to the spec/plans.

- [ ] **Step 4: Run the full local suite**

Run: `npm run typecheck; npm test; npm run test:int`
Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add .github AGENTS.md README.md CONTRIBUTING.md
git commit -m "ci: add 3-os pipeline and repo docs"
```

---

## Self-review checklist (run after implementation)

- [ ] Every Review Focus item has a test in the task that owns the code.
- [ ] `Project`, `ResolvedScene`, `EncodedVideo`, `StaticServer`, `SceneHandle` signatures match across tasks.
- [ ] `npm run moylabs -- render example/project.json out/demo.mp4` produces a playable MP4 with audio.
- [ ] `npm run moylabs -- doctor` prints actionable status.
- [ ] No `dist/` is required; dev runs through `tsx`.
- [ ] M10 (distribution) still owns `tsup` build, `bin` entry, and npm publish.
