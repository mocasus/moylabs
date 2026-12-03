# moylabs M5: Visual Studio

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Edit a model scene visually — inspector, canvas handles, timeline, keyframes, layer CRUD, undo/redo — and save it back to `scene.model.json` while the preview and the renderer share one runtime.

**Architecture:** A React 19 + Vite + Zustand single-page app under `packages/app/studio/` builds to `packages/app/studio-dist/` and is served by the existing viewer server at `/studio`. The studio preview is an iframe running the same `MODEL_RUNTIME_SCRIPT` the engine injects; edits mutate an in-memory `SceneModel` through pure operations and a vanilla Zustand store with a bounded undo stack, then `PUT /api/model` validates and atomically writes the JSON.

**Tech Stack:** TypeScript strict, React 19, Vite, Zustand (vanilla store + `useStore`), zod (via `@moylabs/sdk`), Playwright integration tests, Vitest unit tests.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md` (§7.2–7.5, §8, §9)

## Global Constraints

- Node.js >= 24; TypeScript strict; no `any` in exported signatures.
- The scene page contract is frozen: the studio must not change `<canvas id="c">`, `renderAt(t)`, `TOTAL`, `ready`, `EVENTS`, `?t=`, `?scale=`, or `window.SCENE_START`.
- One renderer: the studio preview must run `MODEL_RUNTIME_SCRIPT` from `@moylabs/sdk`, never a second drawing implementation.
- Model JSON is the only write target. Validate with `parseSceneModel` before writing; write atomically (tmp file + rename).
- Canvas dimensions stay even integers; `SceneModel.canvas` is unchanged by studio edits.
- Freeform `.html` scenes open read-only in the studio; the studio never rewrites HTML.
- Local-first, no backend, no network beyond `127.0.0.1`.
- Studio build output `packages/app/studio-dist/` is gitignored; `npm run build:studio` runs before `npm run test:int`.
- Browser entrypoints import `@moylabs/sdk/browser` (no `node:fs`); Node code may import `@moylabs/sdk`.
- Every interactive control has a label or `aria-label`; inputs are keyboard-focusable.

## Review Focus

1. Opening a freeform scene in the studio shows a read-only notice and never writes JSON. (Task 9)
2. `PUT /api/model` with an invalid model returns 400 and leaves the existing file byte-identical; a traversal path is rejected. (Task 2)
3. A drag that starts on the canvas and ends outside it still finishes one undoable edit and does not produce negative layer sizes. (Tasks 4, 7)
4. Undo/redo after a save flips the dirty flag correctly, and a fresh edit after undo clears the redo stack. (Task 3)
5. An SSE reload while the model is dirty does not discard edits; it surfaces a status instead. (Task 9)

---

## File Structure

```
packages/app/
  vite.config.ts                 # root = studio/, base=/studio/, multi-page build
  studio/
    index.html                   # studio SPA entry
    preview.html                 # iframe entry that installs MODEL_RUNTIME_SCRIPT
    src/
      main.tsx                   # createRoot + store + window.__moylabsStudio hook
      App.tsx                    # 3-pane shell, scene/model loading
      api.ts                     # /api/project, /api/model fetch + save
      preview.ts                 # installs runtime on the preview iframe
      styles.css
      components/
        SceneList.tsx
        LayerTree.tsx
        Stage.tsx                # Preview + CanvasOverlay
        Preview.tsx
        CanvasOverlay.tsx
        Inspector.tsx
        Timeline.tsx
        Toolbar.tsx
  src/
    studio-store.ts              # vanilla Zustand store + undo/redo
    model-ops.ts                 # immutable SceneModel operations
  test/
    studio-store.test.ts
    model-ops.test.ts
    studio-host.int.test.ts
    studio-api.int.test.ts
    studio-load.int.test.ts
    studio-inspector.int.test.ts
    studio-canvas.int.test.ts
    studio-timeline.int.test.ts
    studio-freeform.int.test.ts
packages/sdk/
  src/browser.ts                 # browser-safe re-exports (no node:fs)
  src/geometry.ts
  src/easing.ts                  # + setKeyframe / removeKeyframe
  test/geometry.test.ts
  test/keyframes.test.ts
packages/cli/
  src/cli.ts                     # + studio command, --port in VALUE_FLAGS
  test/studio-args.test.ts
  test/studio-parity.int.test.ts
  test/helpers/ssim.ts
```

---

## Task 1: Built React studio shell served at `/studio`

**Files:**
- Create: `packages/app/vite.config.ts`, `packages/app/studio/index.html`, `packages/app/studio/preview.html`, `packages/app/studio/src/main.tsx`, `packages/app/studio/src/App.tsx`, `packages/app/studio/src/preview.ts`, `packages/app/studio/src/styles.css`
- Modify: `packages/app/package.json`, `package.json`, `tsconfig.json`, `packages/app/src/server.ts`, `.gitignore`, `vitest.config.ts`, `vitest.integration.config.ts`, `packages/sdk/package.json`, `packages/sdk/src/browser.ts`
- Test: `packages/app/test/studio-host.int.test.ts`

**Interfaces:**
- Produces: `npm run build:studio` writes `packages/app/studio-dist/index.html`; `startViewer` serves `/studio` and `/studio/*` from that directory; `<div data-testid="studio">moylabs studio</div>` mounts.
- Produces: `@moylabs/sdk/browser` exporting the model types (`SceneModel`, `Layer`, `LayerType`, `Keyframe`, `Ease`), `parseSceneModel`, easing/keyframe helpers (`valueAt`, `easeValue`, `setKeyframe`, `removeKeyframe`), geometry (`layerBox`, `hitTest`, `resizeBox`), and `MODEL_RUNTIME_SCRIPT`. (`defaultLayer` is app-local, defined in Task 3.)

- [ ] **Step 1: Write the failing integration test**

Create `packages/app/test/studio-host.int.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '../src/server';

let viewer: Viewer;
let browser: Browser;
let page: Page;

beforeAll(async () => {
  if (!existsSync(join(import.meta.dirname, '../studio-dist/index.html'))) {
    execFileSync('npm', ['run', 'build:studio'], {
      cwd: join(import.meta.dirname, '../../..'),
      shell: true,
      stdio: 'inherit'
    });
  }
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/a.html'] }));
  writeFileSync(join(dir, 'scenes', 'a.html'), '<canvas id="c" width="320" height="180"></canvas>');
  viewer = await startViewer({ projectDir: dir, port: 0 });
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => {
  await page?.close();
  await browser?.close();
  await viewer?.close();
});

describe('studio host', () => {
  it('serves the built studio SPA at /studio', async () => {
    const response = await page.goto(`${viewer.url}/studio`);
    expect(response?.status()).toBe(200);
    const shell = page.getByTestId('studio');
    await expect(shell).toBeVisible();
    await expect(shell).toContainText('moylabs studio');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-host.int.test.ts`
Expected: FAIL — `build:studio` is missing and `/studio` returns 404.

- [ ] **Step 3: Add the SDK browser entry and dependency**

`packages/sdk/package.json` exports map:

```json
"exports": { ".": "./src/index.ts", "./browser": "./src/browser.ts" }
```

`packages/sdk/src/browser.ts`:

```ts
export * from './model';
export * from './easing';
export * from './geometry';
export { MODEL_RUNTIME_SCRIPT } from './runtime';
```

Add `geometry.ts` as an empty placeholder in this task (`export {};`) so the entry compiles; Task 4 fills it.

- [ ] **Step 4: Scaffold the Vite app and build**

`packages/app/vite.config.ts`:

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./studio', import.meta.url));

export default defineConfig({
  root,
  base: '/studio/',
  plugins: [react()],
  build: {
    outDir: fileURLToPath(new URL('./studio-dist', import.meta.url)),
    emptyOutDir: true,
    rollupOptions: { input: { studio: `${root}/index.html`, preview: `${root}/preview.html` } }
  },
  server: {
    proxy: { '/api': 'http://127.0.0.1:4173', '/project.json': 'http://127.0.0.1:4173', '/scenes': 'http://127.0.0.1:4173' }
  }
});
```

`packages/app/studio/index.html` loads `/studio/src/main.tsx` (Vite rewrites on build). `main.tsx` calls `createRoot(document.getElementById('root')!).render(<App />)`. `App.tsx` for now returns `<div data-testid="studio">moylabs studio</div>`. `preview.html` contains `<canvas id="c"></canvas>` and loads `/studio/src/preview.ts`; `preview.ts` calls `new Function(MODEL_RUNTIME_SCRIPT)()`.

Install the app dependencies (npm writes the exact versions to the lockfile):

```bash
npm -w @moylabs/app install react react-dom zustand @moylabs/sdk
npm -w @moylabs/app install -D vite @vitejs/plugin-react @types/react @types/react-dom
```

`packages/app/package.json` adds `"scripts": { "build:studio": "vite build", "dev:studio": "vite" }`.

Root `package.json` adds `"build:studio": "npm -w @moylabs/app run build:studio"`, `"dev:studio": "npm -w @moylabs/app run dev:studio"`, and `"pretest:int": "npm run build:studio"`.

- [ ] **Step 5: Serve the build from the server**

In `packages/app/src/server.ts`, add `const studioDir = fileURLToPath(new URL('../studio-dist/', import.meta.url));`. Before the `GET` project-file branch:

```ts
if (pathname === '/studio' || pathname === '/studio/') {
  serveFile(res, join(studioDir, 'index.html'));
  return;
}
if (pathname.startsWith('/studio/')) {
  const file = safeJoin(studioDir, pathname.slice('/studio'.length));
  if (!file) { res.writeHead(404); res.end(); return; }
  serveFile(res, file);
  return;
}
```

If `index.html` is missing, `serveFile` returns 404. Add `packages/app/studio-dist/` to `.gitignore`. Add `@moylabs/sdk/browser` alias next to the existing `@moylabs/sdk` alias in both Vitest configs:

```ts
'@moylabs/sdk/browser': r('./packages/sdk/src/browser.ts'),
```

`tsconfig.json`: add `"jsx": "react-jsx"`, `"lib": ["ES2023", "DOM", "DOM.Iterable"]`, and include `"packages/app/studio/src/**/*.tsx"`.

- [ ] **Step 6: Run the test to verify it passes**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-host.int.test.ts`
Expected: PASS (build then 200 + visible shell).

- [ ] **Step 7: Typecheck and commit**

Run: `npm run typecheck`
Expected: no errors.

```bash
git add packages/app packages/sdk package.json tsconfig.json .gitignore vitest.config.ts vitest.integration.config.ts
git commit -m "feat(studio): serve a built react shell at /studio"
```

---

## Task 2: Project/model API and `studio` CLI command

**Files:**
- Modify: `packages/app/src/server.ts`, `packages/app/src/index.ts`, `packages/cli/src/cli.ts`, `packages/cli/package.json` (if `@moylabs/sdk` is not already a dependency)
- Test: `packages/app/test/studio-api.int.test.ts`, `packages/cli/test/studio-args.test.ts`

**Interfaces:**
- `GET /api/project` → `{ fps: number; scenes: { path: string; kind: 'model' | 'freeform' }[] }`.
- `GET /api/model?scene=<rel>` → `{ scene: string; model: SceneModel }`; 400 for non-`.model.json`, 404 for missing/traversal.
- `PUT /api/model?scene=<rel>` body `{ model: unknown }` → `{ ok: true }`; 400 on zod failure (file unchanged).
- CLI: `moylabs studio [project] [--port n]` starts the viewer and opens `${url}/studio`.

- [ ] **Step 1: Write the failing tests**

Create `packages/app/test/studio-api.int.test.ts`:

```ts
import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { startViewer, type Viewer } from '../src/server';

let viewer: Viewer | undefined;
afterEach(async () => { await viewer?.close(); viewer = undefined; });

const MODEL = {
  version: 1,
  canvas: { width: 320, height: 180 },
  duration: 2,
  background: '#F4F2ED',
  layers: [{ id: 'box', type: 'rect', x: 10, y: 20, width: 40, height: 40, fill: '#2C6FE0' }]
};

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-api-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/intro.model.json', 'scenes/raw.html'] }));
  writeFileSync(join(dir, 'scenes', 'intro.model.json'), JSON.stringify(MODEL));
  writeFileSync(join(dir, 'scenes', 'raw.html'), '<canvas id="c"></canvas>');
  return dir;
}

describe('studio api', () => {
  it('lists scenes with their kind', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    const body = await (await fetch(`${viewer.url}/api/project`)).json();
    expect(body.fps).toBe(30);
    expect(body.scenes).toEqual([
      { path: 'scenes/intro.model.json', kind: 'model' },
      { path: 'scenes/raw.html', kind: 'freeform' }
    ]);
  });

  it('reads and atomically writes a model', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    const got = await (await fetch(`${viewer.url}/api/model?scene=scenes/intro.model.json`)).json();
    expect(got.model.layers[0].id).toBe('box');

    const next = { ...MODEL, layers: [{ ...MODEL.layers[0], x: 99 }] };
    const put = await fetch(`${viewer.url}/api/model?scene=scenes/intro.model.json`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: next })
    });
    expect(put.status).toBe(200);
    expect(JSON.parse(readFileSync(join(dir, 'scenes', 'intro.model.json'), 'utf8')).layers[0].x).toBe(99);
  });

  it('rejects an invalid model without touching the file', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    const before = readFileSync(join(dir, 'scenes', 'intro.model.json'), 'utf8');
    const put = await fetch(`${viewer.url}/api/model?scene=scenes/intro.model.json`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: { version: 1 } })
    });
    expect(put.status).toBe(400);
    expect(readFileSync(join(dir, 'scenes', 'intro.model.json'), 'utf8')).toBe(before);
  });

  it('rejects freeform and traversal scene paths', async () => {
    const dir = project();
    viewer = await startViewer({ projectDir: dir, port: 0 });
    expect((await fetch(`${viewer.url}/api/model?scene=scenes/raw.html`)).status).toBe(400);
    expect((await fetch(`${viewer.url}/api/model?scene=../package.json`)).status).toBe(404);
  });
});
```

Create `packages/cli/test/studio-args.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';

vi.mock('@moylabs/app', () => ({
  startViewer: vi.fn(async () => ({ url: 'http://127.0.0.1:4321', close: async () => {} }))
}));
vi.mock('../src/commands/render', () => ({ renderCommand: vi.fn(async () => ({ out: 'out.mp4' })) }));

import { startViewer } from '@moylabs/app';
import { runCli } from '../src/cli';

describe('studio command', () => {
  it('starts the viewer on the requested port', async () => {
    const out: string[] = [];
    const code = await runCli(['studio', 'example', '--port', '4321'], { out: (m) => out.push(m), err: () => {} });
    expect(code).toBe(0);
    expect(startViewer).toHaveBeenCalledWith(expect.objectContaining({ port: 4321 }));
    expect(out.join('\n')).toContain('/studio');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-api.int.test.ts`
Expected: FAIL — `/api/project` returns 404.

Run: `npx vitest run packages/cli/test/studio-args.test.ts`
Expected: FAIL — `Unknown command: studio`.

- [ ] **Step 3: Implement the API routes**

In `packages/app/src/server.ts`, add a helper (do not reuse the leading-slash `safeJoin`):

```ts
function safeRel(root: string, rel: string): string | undefined {
  const target = resolve(root, rel);
  return target === root || target.startsWith(root + sep) ? target : undefined;
}
```

Add routes before the static-file branch:

- `GET /api/project`: `const project = loadProject(join(projectDir, 'project.json'));` then map `project.scenes` to `{ path, kind: path.endsWith('.model.json') ? 'model' : 'freeform' }`; `sendJson(res, 200, { fps: project.fps, scenes })`. Wrap parse errors in a 400.
- `GET /api/model`: read `scene` from `new URL(req.url,'http://x').searchParams`; if it does not end `.model.json` → 400; `safeRel` → 404; `existsSync` → 404; parse `parseSceneModel(JSON.parse(readFileSync(...)))`; 400 with the zod message on failure; return `{ scene, model }`.
- `PUT /api/model`: same checks; body `parseSceneModel((await JSON.parse(readBody)).model)`; on success write `<file>.<pid>.<Date.now()>.tmp` then `renameSync`; `broadcast()`; `sendJson(res, 200, { ok: true })`.

Import `parseSceneModel` from `@moylabs/sdk`, `loadProject` from `@moylabs/core`, and `renameSync` from `node:fs`. Add `@moylabs/core`, `@moylabs/sdk` to `packages/app/package.json` dependencies.

- [ ] **Step 4: Add the `studio` command**

In `packages/cli/src/cli.ts`: add `--port` to `VALUE_FLAGS` (fixes the existing positional bug for `start`/`edit` too), add a `studio` line to `HELP`, and after the `start`/`edit` branch:

```ts
if (cmd === 'studio') {
  const [projectArg] = positionals(argv.slice(1));
  const projectPath = resolve(projectArg ?? '.');
  const projectDir = statSync(projectPath).isDirectory() ? projectPath : dirname(projectPath);
  const port = Number(flag(argv, '--port') ?? 4173);
  const viewer = await startViewer({
    projectDir,
    port,
    render: async () => (await renderCommand({ project: projectPath, scale: 2 }, io)).out
  });
  io.out(`moylabs studio: ${viewer.url}/studio`);
  io.out('Press Ctrl+C to stop.');
  openBrowser(`${viewer.url}/studio`);
  return 0;
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-api.int.test.ts`
Expected: 4 passed.

Run: `npx vitest run packages/cli/test/studio-args.test.ts`
Expected: 1 passed.

- [ ] **Step 6: Typecheck and commit**

Run: `npm run typecheck`

```bash
git add packages/app packages/cli
git commit -m "feat(app): add project and model api plus studio command"
```

---

## Task 3: Studio store (undo/redo) and model operations

**Files:**
- Create: `packages/app/src/model-ops.ts`, `packages/app/src/studio-store.ts`
- Modify: `packages/app/src/index.ts`
- Test: `packages/app/test/model-ops.test.ts`, `packages/app/test/studio-store.test.ts`

**Interfaces:**
- `@moylabs/sdk` `easing.ts` adds `setKeyframe(frames: Keyframe[] | undefined, t: number, value: number, ease?: Ease): Keyframe[]` (replaces a frame within `1e-6` of `t`, otherwise inserts sorted) and `removeKeyframe(frames: Keyframe[], t: number): Keyframe[]` (removes within `1e-6`). This task owns them because `model-ops` needs them.
- `model-ops.ts`:
  - `type KeyframeProp = 'x' | 'y' | 'scale' | 'rotation' | 'opacity'`
  - `addLayerTo(model: SceneModel, type: LayerType): { model: SceneModel; id: string }`
  - `removeLayerFrom(model: SceneModel, id: string): SceneModel`
  - `updateLayerIn(model: SceneModel, id: string, patch: Partial<Layer>): SceneModel`
  - `reorderLayerIn(model: SceneModel, id: string, toIndex: number): SceneModel`
  - `setTimingIn(model: SceneModel, id: string, timing: Timing): SceneModel`
  - `setKeyframeIn(model: SceneModel, id: string, prop: KeyframeProp, t: number, value: number): SceneModel`
  - `removeKeyframeIn(model: SceneModel, id: string, prop: KeyframeProp, t: number): SceneModel`
  - `layerById(model: SceneModel, id: string): Layer | undefined`
  - All operations return a new model and never mutate the input.
- `studio-store.ts`:
  - `const HISTORY_LIMIT = 100`
  - `interface StudioState` (fields: `scenePath`, `kind`, `fps`, `model: SceneModel | null`, `selectedId: string | null`, `time`, `playing`, `dirty`, `status`, `past: SceneModel[]`, `future: SceneModel[]`; actions `select`, `setTime`, `setPlaying`, `setStatus`, `commit`, `undo`, `redo`, `addLayer`, `removeLayer`, `updateLayer`, `reorderLayer`, `setTiming`, `setKeyframe`, `removeKeyframe`, `markSaved`, `replaceModel`)
  - `createStudioStore(init: { scenePath: string; kind: 'model' | 'freeform'; fps: number; model: SceneModel | null }): StoreApi<StudioState>`

- [ ] **Step 1: Write the failing operation tests**

`packages/app/test/model-ops.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { SceneModel } from '@moylabs/sdk';
import { addLayerTo, removeLayerFrom, setKeyframeIn, reorderLayerIn, updateLayerIn } from '../src/model-ops';

const base: SceneModel = {
  version: 1,
  canvas: { width: 320, height: 180 },
  duration: 2,
  background: '#fff',
  layers: [{ id: 'a', type: 'rect', x: 0, y: 0, width: 20, height: 20, fill: '#000' }]
};

describe('model ops', () => {
  it('adds a layer without mutating the input and returns its id', () => {
    const { model, id } = addLayerTo(base, 'ellipse');
    expect(base.layers).toHaveLength(1);
    expect(model.layers).toHaveLength(2);
    expect(model.layers[1].id).toBe(id);
  });

  it('removes a layer by id', () => {
    expect(removeLayerFrom(base, 'a').layers).toHaveLength(0);
  });

  it('reorders layers and clamps the index', () => {
    const two = addLayerTo(base, 'text').model;
    const moved = reorderLayerIn(two, two.layers[1].id, 0);
    expect(moved.layers[0].id).toBe(two.layers[1].id);
    expect(reorderLayerIn(two, 'a', 99).layers[1].id).toBe('a');
  });

  it('replaces a keyframe at the same time instead of duplicating it', () => {
    const m1 = setKeyframeIn(base, 'a', 'x', 1, 10);
    const m2 = setKeyframeIn(m1, 'a', 'x', 1, 25);
    expect(m2.layers[0].keyframes?.x).toEqual([{ t: 1, value: 25 }]);
  });

  it('ignores updates to an unknown layer', () => {
    expect(updateLayerIn(base, 'missing', { x: 5 })).toBe(base);
  });
});
```

- [ ] **Step 2: Write the failing store tests**

`packages/app/test/studio-store.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { SceneModel } from '@moylabs/sdk';
import { createStudioStore, HISTORY_LIMIT } from '../src/studio-store';

const model: SceneModel = {
  version: 1,
  canvas: { width: 320, height: 180 },
  duration: 2,
  layers: [{ id: 'a', type: 'rect', x: 0, y: 0, width: 20, height: 20, fill: '#000' }]
};

const make = () => createStudioStore({ scenePath: 'scenes/a.model.json', kind: 'model', fps: 30, model });

describe('studio store', () => {
  it('commits, undoes, and redoes model edits', () => {
    const store = make();
    store.getState().addLayer('ellipse');
    expect(store.getState().model!.layers).toHaveLength(2);
    expect(store.getState().dirty).toBe(true);
    store.getState().undo();
    expect(store.getState().model!.layers).toHaveLength(1);
    store.getState().redo();
    expect(store.getState().model!.layers).toHaveLength(2);
  });

  it('clears redo after a new edit', () => {
    const store = make();
    store.getState().updateLayer('a', { x: 10 });
    store.getState().undo();
    expect(store.getState().future).toHaveLength(1);
    store.getState().updateLayer('a', { x: 20 });
    expect(store.getState().future).toHaveLength(0);
  });

  it('caps history at HISTORY_LIMIT', () => {
    const store = make();
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) store.getState().updateLayer('a', { x: i });
    expect(store.getState().past).toHaveLength(HISTORY_LIMIT);
  });

  it('clears selection when the selected layer is removed', () => {
    const store = make();
    store.getState().select('a');
    store.getState().removeLayer('a');
    expect(store.getState().selectedId).toBeNull();
  });

  it('does not record history for a no-op or freeform scene', () => {
    const store = make();
    store.getState().updateLayer('missing', { x: 1 });
    expect(store.getState().past).toHaveLength(0);
    const free = createStudioStore({ scenePath: 'scenes/raw.html', kind: 'freeform', fps: 30, model: null });
    free.getState().addLayer('rect');
    expect(free.getState().model).toBeNull();
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npx vitest run packages/app/test/model-ops.test.ts packages/app/test/studio-store.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 4: Implement `model-ops.ts` and the SDK keyframe helpers**

Add `setKeyframe`/`removeKeyframe` to `packages/sdk/src/easing.ts` (already exported from `index.ts`/`browser.ts` by wildcard). `addLayerTo` uses a local `defaultLayer(type, canvas)` in `model-ops.ts` (not sdk), so Task 4 stays geometry-only:

```ts
const defaults: Record<LayerType, Omit<Layer, 'id' | 'type'>> = {
  rect: { x: canvas.width / 2 - 60, y: canvas.height / 2 - 40, width: 120, height: 80, fill: '#2C6FE0' },
  ellipse: { x: canvas.width / 2 - 40, y: canvas.height / 2 - 40, width: 80, height: 80, fill: '#2C6FE0' },
  text: { x: canvas.width / 2 - 80, y: canvas.height / 2, text: 'Text', font: '700 48px sans-serif', color: '#1D1D1F' },
  image: { x: canvas.width / 2 - 80, y: canvas.height / 2 - 45, width: 160, height: 90 },
  group: { x: 0, y: 0, children: [] }
};
```

Generate ids as `type-1`, `type-2`, … skipping existing ids (deterministic, no `crypto` dependency). `setKeyframeIn`/`removeKeyframeIn` delegate to the SDK helpers added in this step.

- [ ] **Step 5: Implement `studio-store.ts`**

Vanilla Zustand:

```ts
import { createStore, type StoreApi } from 'zustand/vanilla';
```

`commit(next)` pushes the current model onto `past` (cap `HISTORY_LIMIT`), clears `future`, sets `model: next`, `dirty: true`. `undo()` moves `model` into `future`, pops `past`, sets `dirty: true`. `redo()` reverses. Every mutating action builds `next` with `model-ops`; if `next === model` or `model === null`, return without touching history. `addLayer` selects the new id. `markSaved` sets `dirty: false`. `replaceModel` sets model with no history and `dirty: false`. `setTime` clamps to `[0, model.duration]`.

Export from `packages/app/src/index.ts`.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx vitest run packages/app/test/model-ops.test.ts packages/app/test/studio-store.test.ts`
Expected: all pass.

- [ ] **Step 7: Typecheck and commit**

Run: `npm run typecheck`

```bash
git add packages/app packages/sdk/src/easing.ts
git commit -m "feat(studio): add model operations and undoable store"
```

---

## Task 4: Geometry, hit testing, and resize math

**Files:**
- Create: `packages/sdk/src/geometry.ts`
- Modify: `packages/sdk/src/index.ts`, `packages/sdk/test/geometry.test.ts`
- Test: `packages/sdk/test/geometry.test.ts`

**Interfaces:**
- `interface Box { x: number; y: number; width: number; height: number }`
- `type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'`
- `layerBox(layer: Layer, t: number): Box` — applies `valueAt` for `x`, `y`, `scale`; returns the unrotated box (`x`, `y`, `width * scale`, `height * scale`). Text without `width`/`height` uses `estimateTextSize(layer)`.
- `hitTest(layers: Layer[], x: number, y: number, t: number): Layer | null` — topmost first (reverse array order), skips layers outside `timing`, converts the point into the layer's rotated local space, returns the matching layer. Groups match by their union box.
- `resizeBox(box: Box, handle: ResizeHandle, dx: number, dy: number): Box` — moves the dragged edges, clamps width/height to a minimum of 1, never returns negative dimensions.

- [ ] **Step 1: Write the failing test**

`packages/sdk/test/geometry.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Layer } from '../src/model';
import { hitTest, layerBox, resizeBox } from '../src/geometry';

const rect: Layer = { id: 'r', type: 'rect', x: 10, y: 20, width: 100, height: 50, fill: '#000' };

describe('geometry', () => {
  it('computes a box with scale and keyframed position', () => {
    const layer: Layer = { ...rect, scale: 2, keyframes: { x: [{ t: 0, value: 0 }, { t: 1, value: 50 }] } };
    expect(layerBox(layer, 0.5)).toEqual({ x: 25, y: 20, width: 200, height: 100 });
  });

  it('does not hit a layer before its in-time', () => {
    const layer: Layer = { ...rect, timing: { in: 1 } };
    expect(hitTest([layer], 20, 30, 0)).toBeNull();
    expect(hitTest([layer], 20, 30, 1)).toBe(layer);
  });

  it('hits rotated layers in local space', () => {
    const layer: Layer = { ...rect, rotation: 45 };
    expect(hitTest([layer], 55, 45, 0)).toBe(layer);
  });

  it('clamps resize to a positive size', () => {
    expect(resizeBox({ x: 0, y: 0, width: 100, height: 50 }, 'w', 500, 0)).toEqual({ x: 99, y: 0, width: 1, height: 50 });
    expect(resizeBox({ x: 0, y: 0, width: 100, height: 50 }, 'se', 20, 10)).toEqual({ x: 0, y: 0, width: 120, height: 60 });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run packages/sdk/test/geometry.test.ts`
Expected: FAIL — `/geometry` has no exports.

- [ ] **Step 3: Implement `geometry.ts`**

`estimateTextSize` parses the first pixel size out of `font` with `/(\d+(?:\.\d+)?)px/` (default 48), then returns `{ width: (text?.length ?? 0) * size * 0.55, height: size }`. Rotation hit test: translate the point to the layer center, rotate by `-rotation`, translate back, then test the axis-aligned box. `resizeBox` maps each handle to which edges move (`n`/`s` update `y`/`height`, `w`/`e` update `x`/`width`); after applying deltas, if width or height `< 1`, clamp to 1 and fix the opposite edge. Export from `index.ts` and `browser.ts` (already wildcarding).

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run packages/sdk/test/geometry.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck`

```bash
git add packages/sdk
git commit -m "feat(sdk): add layer geometry and hit testing"
```

---

## Task 5: App shell — load project/model, scene list, layer tree, shared-runtime preview, scrub

**Files:**
- Create: `packages/app/studio/src/api.ts`, `packages/app/studio/src/components/SceneList.tsx`, `packages/app/studio/src/components/LayerTree.tsx`, `packages/app/studio/src/components/Preview.tsx`, `packages/app/studio/src/components/Stage.tsx`
- Modify: `packages/app/studio/src/App.tsx`, `packages/app/studio/src/main.tsx`, `packages/app/studio/src/styles.css`, `packages/app/studio/preview.html`, `packages/app/studio/src/preview.ts`
- Test: `packages/app/test/studio-load.int.test.ts`

**Interfaces:**
- `api.ts`: `fetchProject(url: string): Promise<{ fps: number; scenes: { path: string; kind: 'model' | 'freeform' }[] }>`, `fetchModel(scene: string): Promise<SceneModel>`, `saveModel(scene: string, model: SceneModel): Promise<void>`.
- `main.tsx` assigns `window.__moylabsStudio = store` for integration tests (declare it in `studio/src/env.d.ts`).
- `Preview` renders `<iframe data-testid="preview" src="/studio/preview.html">` and calls `iframe.contentWindow.__moylabsModel.preload(model)` then `.render(model, time)` on every model/time/ready change.
- `window.__moylabsModel` shape: `{ preload(model): Promise<void>; render(model, t): void }` (from `MODEL_RUNTIME_SCRIPT`).
- Preview DOM ids: `data-testid="scene-<index>"`, `data-testid="layer-<id>"`, `data-testid="scrub"`, `data-testid="time"`.

- [ ] **Step 1: Write the failing test**

`packages/app/test/studio-load.int.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '../src/server';

const MODEL = {
  version: 1, canvas: { width: 320, height: 180 }, duration: 2, background: '#F4F2ED',
  layers: [{ id: 'box', type: 'rect', x: 10, y: 20, width: 40, height: 40, fill: '#2C6FE0' }]
};

let viewer: Viewer; let browser: Browser; let page: Page;

beforeAll(async () => {
  if (!existsSync(join(import.meta.dirname, '../studio-dist/index.html'))) {
    execFileSync('npm', ['run', 'build:studio'], { cwd: join(import.meta.dirname, '../../..'), shell: true, stdio: 'inherit' });
  }
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-load-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/intro.model.json'] }));
  writeFileSync(join(dir, 'scenes', 'intro.model.json'), JSON.stringify(MODEL));
  viewer = await startViewer({ projectDir: dir, port: 0 });
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => { await page?.close(); await browser?.close(); await viewer?.close(); });

describe('studio load', () => {
  it('renders the model through the shared runtime', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await expect(page.getByTestId('scene-0')).toBeVisible();
    await expect(page.getByTestId('layer-box')).toBeVisible();
    await page.waitForFunction(() => {
      const win = (window as any).__moylabsStudio;
      return win && win.getState().model;
    });
    await page.frameLocator('[data-testid="preview"]').locator('canvas#c').waitFor();
    const pixel = await page.evaluate(() => {
      const frame = document.querySelector('[data-testid="preview"]') as HTMLIFrameElement;
      const canvas = frame.contentDocument!.getElementById('c') as HTMLCanvasElement;
      const data = canvas.getContext('2d')!.getImageData(15, 25, 1, 1).data;
      return [data[0], data[1], data[2]];
    });
    expect(pixel).toEqual([0x2c, 0x6f, 0xe0]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-load.int.test.ts`
Expected: FAIL — the placeholder App renders no scene list or preview.

- [ ] **Step 3: Implement preview + API + layout**

`preview.ts`:

```ts
import { MODEL_RUNTIME_SCRIPT } from '@moylabs/sdk/browser';
new Function(MODEL_RUNTIME_SCRIPT)();
```

`Preview.tsx` creates the iframe, waits for `onLoad`, then on `[ready, model, time]`:

```ts
const win = ref.current?.contentWindow as (Window & { __moylabsModel?: { preload: (m: SceneModel) => Promise<void>; render: (m: SceneModel, t: number) => void } }) | null;
if (!ready || !win?.__moylabsModel) return;
void win.__moylabsModel.preload(model).then(() => win.__moylabsModel!.render(model, time));
```

`App.tsx`: read `scene` from `location.search` (default the first scene). Fetch `/api/project`, create the store once with `useState(() => createStudioStore(...))`, fetch the model, then `replaceModel`. Wrap the app in a Zustand context provider and expose `window.__moylabsStudio`. Layout: `<SceneList>`, `<Stage>` (Preview + placeholder overlay), `<LayerTree>`, `<Inspector>` placeholder, `<Timeline>` placeholder, `<Toolbar>` placeholder, scrub bound to `state.time` / `setTime`.

`SceneList` and `LayerTree` subscribe with `useStore(store, selector)`. Layer rows are buttons with `data-testid={`layer-${layer.id}`}` and call `select(id)`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-load.int.test.ts`
Expected: PASS — the sampled preview pixel is the blue rect.

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck`

```bash
git add packages/app
git commit -m "feat(studio): load models and preview through the shared runtime"
```

---

## Task 6: Inspector, save, and undo/redo toolbar

**Files:**
- Create: `packages/app/studio/src/components/Inspector.tsx`, `packages/app/studio/src/components/Toolbar.tsx`
- Modify: `packages/app/studio/src/App.tsx`, `packages/app/studio/src/api.ts`
- Test: `packages/app/test/studio-inspector.int.test.ts`

**Interfaces:**
- Inspector fields (inputs, `data-testid`): `prop-x`, `prop-y`, `prop-width`, `prop-height`, `prop-scale`, `prop-rotation`, `prop-opacity`, `prop-fill`, `prop-text`, `prop-in`, `prop-out`. Each commits on change through `updateLayer` / `setTiming`.
- Toolbar buttons: `data-testid="save"`, `data-testid="undo"`, `data-testid="redo"`, status text `data-testid="status"`, dirty dot `data-testid="dirty"`.
- Save calls `saveModel(scene, model)` then `markSaved()`; a failed save keeps `dirty` and shows the error in status.
- Keyboard: `Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Shift+Z` redo, `Ctrl/Cmd+S` save (ignored while an input is focused except save).

- [ ] **Step 1: Write the failing test**

`packages/app/test/studio-inspector.int.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '../src/server';

const MODEL = {
  version: 1, canvas: { width: 320, height: 180 }, duration: 2, background: '#F4F2ED',
  layers: [{ id: 'box', type: 'rect', x: 10, y: 20, width: 40, height: 40, fill: '#2C6FE0' }]
};

let viewer: Viewer; let browser: Browser; let page: Page; let dir: string;

beforeAll(async () => {
  if (!existsSync(join(import.meta.dirname, '../studio-dist/index.html'))) {
    execFileSync('npm', ['run', 'build:studio'], { cwd: join(import.meta.dirname, '../../..'), shell: true, stdio: 'inherit' });
  }
  dir = mkdtempSync(join(tmpdir(), 'moylabs-studio-inspector-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/intro.model.json'] }));
  writeFileSync(join(dir, 'scenes', 'intro.model.json'), JSON.stringify(MODEL));
  viewer = await startViewer({ projectDir: dir, port: 0 });
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => { await page?.close(); await browser?.close(); await viewer?.close(); });

describe('studio inspector', () => {
  it('edits a layer, saves it, undoes, and redoes', async () => {
    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.getByTestId('layer-box').click();
    await page.getByTestId('prop-x').fill('100');
    await expect(page.getByTestId('dirty')).toBeVisible();

    await page.getByTestId('save').click();
    await expect(page.getByTestId('dirty')).toBeHidden();
    const saved = JSON.parse(readFileSync(join(dir, 'scenes', 'intro.model.json'), 'utf8'));
    expect(saved.layers[0].x).toBe(100);

    await page.getByTestId('undo').click();
    await expect(page.getByTestId('prop-x')).toHaveValue('10');
    await page.getByTestId('redo').click();
    await expect(page.getByTestId('prop-x')).toHaveValue('100');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-inspector.int.test.ts`
Expected: FAIL — no `prop-x` input.

- [ ] **Step 3: Implement the inspector and toolbar**

The Inspector reads the selected layer with `useStore(store, s => layerById(s.model!, s.selectedId!))` (guard null). Inputs are store-controlled (`value={String(layer.x ?? 0)}`); each `onChange` parses `Number(value)` (empty → 0) and calls `updateLayer`, so one Playwright `fill` is one input event and one history entry. **Pin: `markSaved` only clears the dirty flag and leaves history untouched**; therefore after saving, one undo returns `x: 10` and one redo returns `x: 100`.

Toolbar renders Save/Undo/Redo, disabled when `past`/`future` are empty, plus the dirty dot and status. Wire the shortcuts in `App`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-inspector.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck`

```bash
git add packages/app
git commit -m "feat(studio): add inspector, save, and undo redo"
```

---

## Task 7: Canvas overlay — drag, resize, rotate

**Files:**
- Create: `packages/app/studio/src/components/CanvasOverlay.tsx`
- Modify: `packages/app/studio/src/components/Stage.tsx`, `packages/app/studio/src/App.tsx`
- Test: `packages/app/test/studio-canvas.int.test.ts`

**Interfaces:**
- The stage is a positioned box with the model aspect ratio. An overlay `data-testid="canvas-overlay"` sits exactly over the preview. Pointer coordinates map to model space: `(client - rect.left) / rect.width * model.canvas.width`.
- Selected layer draws an outline (`data-testid="bbox"`) plus 8 resize handles `data-handle="nw|n|ne|e|se|s|sw|w"` and a rotate handle `data-handle="rotate"`.
- Pointer down on the body starts a move; pointer down on a handle starts a resize/rotate; `setPointerCapture` keeps events while outside.
- Every drag produces exactly one history entry (commit on pointer up, using a working copy during the drag).
- Live snapping: positions round to the nearest integer; resize uses `resizeBox` with a minimum of 1.

- [ ] **Step 1: Write the failing test**

`packages/app/test/studio-canvas.int.test.ts` (reuses the same project fixture; model has a 40x40 rect at 10,20 on a 320x180 canvas):

```ts
// after the same beforeAll setup as studio-inspector ...
it('moves, resizes, and rotates a layer with one undo step each', async () => {
  await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
  await page.getByTestId('layer-box').click();
  const overlay = await page.getByTestId('canvas-overlay').boundingBox();
  expect(overlay).not.toBeNull();
  const sx = overlay!.width / 320;
  const sy = overlay!.height / 180;

  await page.mouse.move(overlay!.x + 30 * sx, overlay!.y + 40 * sy);
  await page.mouse.down();
  await page.mouse.move(overlay!.x + 80 * sx, overlay!.y + 90 * sy, { steps: 5 });
  await page.mouse.up();
  let state = await page.evaluate(() => (window as any).__moylabsStudio.getState());
  expect(state.model.layers[0].x).toBe(60);
  expect(state.model.layers[0].y).toBe(70);
  expect(state.past).toHaveLength(1);

  await page.getByTestId('undo').click();
  state = await page.evaluate(() => (window as any).__moylabsStudio.getState());
  expect(state.model.layers[0].x).toBe(10);

  const handle = await page.locator('[data-handle="se"]').boundingBox();
  await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle!.x + handle!.width / 2 + 20 * sx, handle!.y + handle!.height / 2 + 10 * sy, { steps: 5 });
  await page.mouse.up();
  state = await page.evaluate(() => (window as any).__moylabsStudio.getState());
  expect(state.model.layers[0].width).toBe(60);
  expect(state.model.layers[0].height).toBe(50);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-canvas.int.test.ts`
Expected: FAIL — no overlay.

- [ ] **Step 3: Implement the overlay**

Use `useSyncExternalStore` via `useStore` for selection/model. Keep drag state in a ref (`{ mode, start, original }`). During a drag, call `replaceModel` on a working copy so the preview updates live without polluting history; on pointer up call `commit(finalModel)` once. Use `e.currentTarget.setPointerCapture(e.pointerId)`. Rotation is computed from the angle between the pointer and the layer center, rounded to whole degrees. The overlay must not intercept pointer events when no layer is selected (set `pointer-events: none` on the container and `auto` on the bbox/handles) except a click on empty space which selects the topmost layer via `hitTest`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-canvas.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck`

```bash
git add packages/app
git commit -m "feat(studio): drag resize and rotate layers on canvas"
```

---

## Task 8: Timeline — clips and keyframes

**Files:**
- Create: `packages/app/studio/src/components/Timeline.tsx`
- Modify: `packages/app/studio/src/App.tsx`, `packages/app/src/studio-store.ts`
- Test: `packages/app/test/studio-timeline.int.test.ts`

**Interfaces:**
- Timeline shows one row per layer; the x axis maps `[0, model.duration]` to `[0, 100%]`.
- Clip `data-testid={`clip-${id}`}` spans `[timing.in ?? 0, timing.out ?? duration]`. Dragging the clip body shifts both edges; dragging its left/right `data-edge="in"|"out"` moves one edge. Times clamp to `[0, duration]` and snap to `1 / fps` via `snapTime(t, fps)`.
- Keyframe dots `data-testid={`kf-${id}-${prop}-${index}`}` appear on the row for numeric props. Clicking `data-testid="add-keyframe"` inserts a keyframe at the playhead with the current value; `data-testid="remove-keyframe"` removes the nearest keyframe at or before the playhead; dragging a dot moves its `t` (snapped).
- Playhead: clicking the ruler sets `time`; `data-testid="playhead"` reflects it.

- [ ] **Step 1: Write the failing test**

`packages/app/test/studio-timeline.int.test.ts` (same fixture; extend the model with `timing` and a keyframe if needed):

```ts
it('moves a clip and adds a keyframe', async () => {
  await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
  await page.getByTestId('layer-box').click();
  const clip = await page.getByTestId('clip-box').boundingBox();
  const timeline = await page.getByTestId('timeline').boundingBox();
  const perSecond = timeline!.width / 2; // duration = 2s
  await page.mouse.move(clip!.x + clip!.width / 2, clip!.y + clip!.height / 2);
  await page.mouse.down();
  await page.mouse.move(clip!.x + clip!.width / 2 + perSecond * 0.5, clip!.y + clip!.height / 2, { steps: 5 });
  await page.mouse.up();
  let state = await page.evaluate(() => (window as any).__moylabsStudio.getState());
  expect(state.model.layers[0].timing.in).toBeCloseTo(0.5, 1);

  await page.getByTestId('add-keyframe').click();
  state = await page.evaluate(() => (window as any).__moylabsStudio.getState());
  expect(state.model.layers[0].keyframes?.x?.[0]).toMatchObject({ t: 0, value: 10 });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-timeline.int.test.ts`
Expected: FAIL — no `timeline` / `clip-box`.

- [ ] **Step 3: Implement timeline and `snapTime`**

Add `snapTime(t: number, fps: number): number` to `model-ops.ts` (`Math.round(t * fps) / fps`, clamped by callers) and import it in the timeline and store. Timeline uses pointer capture and the same working-copy/commit-on-up pattern as the canvas. Add `data-testid="timeline"`, `data-testid="playhead"`, ruler click. Add keyframe add/remove buttons in the inspector or a timeline toolbar; they call `setKeyframe(id, prop, snapTime(time, fps), valueAt(...))` and `removeKeyframe`.

`valueAt` comes from `@moylabs/sdk/browser`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-timeline.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck`

```bash
git add packages/app
git commit -m "feat(studio): add timeline clips and keyframe editing"
```

---

## Task 9: Freeform read-only and live-reload safety

**Files:**
- Modify: `packages/app/studio/src/App.tsx`, `packages/app/studio/src/components/Preview.tsx`, `packages/app/studio/src/components/Toolbar.tsx`
- Test: `packages/app/test/studio-freeform.int.test.ts`

**Interfaces:**
- When `kind === 'freeform'`: show `data-testid="readonly"` with the text “This scene is a hand-written page. Review it in the viewer.”; disable Save; render the raw scene in a read-only iframe (`src={'/' + scene}`); no overlay.
- Subscribing to `/api/events`: on `reload`, if `dirty === false`, refetch the model and `replaceModel` (status “Reloaded from disk”); if `dirty === true`, set status “File changed on disk — save or reload” and leave the model untouched.
- `data-testid="reload"` re-fetches the model when the user chooses to discard local edits.

- [ ] **Step 1: Write the failing test**

`packages/app/test/studio-freeform.int.test.ts`:

```ts
// fixture project has scenes/intro.model.json and scenes/raw.html
it('shows a freeform scene read-only', async () => {
  await page.goto(`${viewer.url}/studio?scene=scenes/raw.html`);
  await expect(page.getByTestId('readonly')).toBeVisible();
  await expect(page.getByTestId('save')).toBeDisabled();
  const html = readFileSync(join(dir, 'scenes', 'raw.html'), 'utf8');
  expect(html).toContain('canvas'); // unchanged
});

it('does not clobber a dirty model on reload', async () => {
  await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
  await page.getByTestId('layer-box').click();
  await page.getByTestId('prop-x').fill('77');
  writeFileSync(join(dir, 'scenes', 'intro.model.json'), JSON.stringify({ ...MODEL, layers: [{ ...MODEL.layers[0], x: 5 }] }));
  await page.waitForFunction(() => (document.querySelector('[data-testid="status"]') as HTMLElement)?.textContent?.includes('File changed'));
  const x = await page.evaluate(() => (window as any).__moylabsStudio.getState().model.layers[0].x);
  expect(x).toBe(77);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-freeform.int.test.ts`
Expected: FAIL — no read-only notice; reload overwrites.

- [ ] **Step 3: Implement read-only mode and the SSE guard**

`App` branches on `kind`: freeform renders a `<div data-testid="readonly">` plus an iframe of the scene and no store mutations. Add the `EventSource` effect with the dirty guard. Toolbar disables Save/Undo/Redo and the overlay for freeform. `reload` action sets `model` from disk, `replaceModel`, `markSaved`-equivalent, status. Make sure the watcher ignores `.moylabs`, `out`, and `selection` (already true).

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-freeform.int.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck`

```bash
git add packages/app
git commit -m "feat(studio): keep freeform scenes read-only and protect dirty edits"
```

---

## Task 10: Parity (SSIM), docs, and M5 acceptance

**Files:**
- Create: `packages/cli/test/helpers/ssim.ts`, `packages/cli/test/studio-parity.int.test.ts`
- Modify: `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `docs/planning/task_plan.md`, `docs/planning/findings.md`, `docs/planning/progress.md`, `AGENTS.md` (commands)

**Interfaces:**
- `ssim(page: Page, a: Buffer, b: Buffer): Promise<number>` loads both PNGs in the page, converts to grayscale, and returns mean SSIM over 8x8 windows using `C1=(0.01*255)^2`, `C2=(0.03*255)^2`.
- The parity test renders a model to PNG with `stillsCommand({ page: writeModelPage(dir, modelPath, 0), outDir, times: [1], scale: 1 }, io)` and compares it with the studio preview canvas at `t=1`; asserts `ssim >= 0.98`.

- [ ] **Step 1: Write the failing parity test**

`packages/cli/test/studio-parity.int.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright';
import { startViewer, type Viewer } from '@moylabs/app';
import { writeModelPage, type SceneModel } from '@moylabs/sdk';
import { stillsCommand } from '../src/commands/stills';
import { ssim } from './helpers/ssim';

const MODEL: SceneModel = {
  version: 1, canvas: { width: 320, height: 180 }, duration: 2, background: '#F4F2ED',
  layers: [
    { id: 'box', type: 'rect', x: 10, y: 20, width: 80, height: 60, fill: '#2C6FE0',
      keyframes: { x: [{ t: 0, value: 10 }, { t: 1, value: 120 }, { t: 2, value: 10 }] } },
    { id: 'title', type: 'text', x: 40, y: 140, text: 'Studio parity', font: '700 24px sans-serif', color: '#1D1D1F' }
  ]
};

let viewer: Viewer; let browser: Browser; let page: Page; let dir: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'moylabs-parity-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/intro.model.json'] }));
  writeFileSync(join(dir, 'scenes', 'intro.model.json'), JSON.stringify(MODEL));
  viewer = await startViewer({ projectDir: dir, port: 0 });
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => { await page?.close(); await browser?.close(); await viewer?.close(); });

describe('studio parity', () => {
  it('matches the engine still within SSIM 0.98', async () => {
    const outDir = join(dir, 'stills');
    const pagePath = writeModelPage(dir, join(dir, 'scenes', 'intro.model.json'), 0);
    const [png] = await stillsCommand({ page: pagePath, outDir, times: [1], scale: 1 }, { out: () => {}, err: () => {} });
    const rendered = readFileSync(png);

    await page.goto(`${viewer.url}/studio?scene=scenes/intro.model.json`);
    await page.waitForFunction(() => (window as any).__moylabsStudio?.getState().model);
    const preview = await page.evaluate(async () => {
      (window as any).__moylabsStudio.getState().setTime(1);
      await new Promise((r) => setTimeout(r, 150)); // let the preview effect preload + render
      const frame = document.querySelector('[data-testid="preview"]') as HTMLIFrameElement;
      return (frame.contentDocument!.getElementById('c') as HTMLCanvasElement).toDataURL('image/png');
    });
    const score = await ssim(page, rendered, Buffer.from(preview.split(',')[1], 'base64'));
    expect(score).toBeGreaterThanOrEqual(0.98);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run --config vitest.integration.config.ts packages/cli/test/studio-parity.int.test.ts`
Expected: FAIL — `helpers/ssim` missing.

- [ ] **Step 3: Implement the SSIM helper**

Convert each buffer to a data URL, load with `new Image()`, draw both onto equally sized canvases, read `ImageData`, compute luminance per pixel (`0.299r + 0.587g + 0.114b`), then for each 8x8 block compute means, variances, and covariance; accumulate `((2*muA*muB+C1)*(2*cov+C2)) / ((muA^2+muB^2+C1)*(varA+varB+C2))`; return the mean. Throw if the image dimensions differ.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run --config vitest.integration.config.ts packages/cli/test/studio-parity.int.test.ts`
Expected: PASS with `ssim >= 0.98`.

- [ ] **Step 5: Run the whole suite**

Run: `npm run typecheck`
Run: `npm run build:studio`
Run: `npm test`
Run: `npm run test:int`
Expected: all green (unit count grows; integration includes the M5 studio tests).

- [ ] **Step 6: Update docs and the ledger**

- `README.md`: add a **Studio** section (`moylabs studio demo`, what it edits, read-only freeform, save writes `scene.model.json`) and add `studio` to the CLI table.
- `ROADMAP.md`: mark M5 shipped in “Where we are” and the milestone table.
- `CHANGELOG.md`: add an M5 entry.
- `AGENTS.md`: add `npm run build:studio` to Commands and `packages/app/studio/` to Layout.
- `docs/planning/task_plan.md`: tick M5.
- `docs/planning/findings.md`: record the studio build/serve decision and the `@moylabs/sdk/browser` subpath (why: `node:fs` must not enter the browser bundle).
- `docs/planning/progress.md`: add the M5 execution ledger with test counts and any rulings.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(studio): ship visual studio v1"
```

---

## Self-Review Notes

- **Spec coverage:** studio loads and edits a model (Tasks 5–7); inspector (6); timeline (8); canvas drag/resize/rotate (7); keyframes (8); add/remove/reorder layers (3, 5); inline text editing (6, `prop-text`); undo/redo (3, 6); save writes `scene.model.json` (2, 6); render matches preview via SSIM (10); freeform read-only (9).
- **Deliberate deviation:** the spec’s package table puts the scene model in `core`; M4 established it in `sdk`, so geometry lives in `sdk` and editing operations in `app` to avoid churning shipped M4 code.
- **Dependency direction:** `app` and `cli` import `sdk`/`core`; `engine` remains free of `app`. The browser entrypoint is `@moylabs/sdk/browser`, so `page.ts` (uses `node:fs`) never enters the studio bundle.
- **Uncovered-input tests:** freeform writes (Task 9), invalid PUT (Task 2), drag past the canvas edge (Task 4 resize clamp + Task 7 pointer capture), undo-after-save dirty flag (Task 3/6), SSE while dirty (Task 9).
