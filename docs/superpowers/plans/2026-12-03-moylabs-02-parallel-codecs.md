# moylabs M2a: Parallel Render + Codec Selection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render a project's scenes with bounded concurrency and choose H.264 or HEVC, resolved from `project.json` plus CLI overrides.

**Architecture:** `@moylabs/core` owns a validated `RenderConfig`. `@moylabs/engine` owns codec selection, capability gating, and a `mapConcurrent` helper. `@moylabs/cli` wires flags and renders scenes through a per-scene browser session, preserving `project.json` order in the final MP4.

**Tech Stack:** TypeScript strict, Vitest, Playwright, WebCodecs (`VideoEncoder`), ffmpeg/ffprobe.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md`

## Global Constraints

- Node.js >= 24; Windows, macOS, Linux.
- The scene page contract is frozen.
- Canvas width/height even; all scenes in one project must share dimensions.
- `encodeSceneToH264` stays as a compatibility wrapper; new code uses `encodeScene`.
- No AI generation, no cloud backend.
- Every task is TDD: failing test → run → implement → pass → commit.

## Review Focus

1. Final scene order must match `project.json` even when workers finish out of order. (Task 4)
2. A scene that throws must close every browser and the server, and leave no partial MP4. (Task 4)
3. HEVC unsupported on a machine must throw `UnsupportedCodecError`, never write a corrupt file. (Task 3)
4. `parallel` must clamp to at least 1 and never deadlock or skip a scene. (Task 1, Task 2)
5. CLI overrides must beat `project.json`, and `codec: "auto"` must resolve to H.264. (Task 1, Task 5)

---

## Task 1: RenderConfig resolution

**Files:**
- Create: `packages/core/src/config.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/config.test.ts`

**Interfaces:**
- Consumes: `Project`.
- Produces: `type Codec = 'h264' | 'hevc' | 'prores4444'`; `interface RenderOverrides { fps?; scale?; codec?: Codec | 'auto'; bitrate?; parallel? }`; `interface RenderConfig { fps: number; scale: number; codec: Codec; bitrate?: number; parallel: number }`; `resolveConfig(project: Project, overrides: RenderOverrides, cpuCount?: number): RenderConfig`.

- [ ] **Step 1: Write the failing test**

`packages/core/test/config.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { resolveConfig } from '../src/config';
import { parseProject } from '../src/project';

const project = parseProject({ fps: 24, scenes: ['a.html'], codec: 'hevc' });

describe('resolveConfig', () => {
  it('uses project fps and codec, and default scale/parallel', () => {
    const c = resolveConfig(project, {}, 8);
    expect(c).toEqual({ fps: 24, scale: 2, codec: 'hevc', parallel: 3 });
  });

  it('lets overrides win', () => {
    const c = resolveConfig(project, { fps: 30, scale: 1, codec: 'h264', bitrate: 8_000_000, parallel: 1 }, 8);
    expect(c).toEqual({ fps: 30, scale: 1, codec: 'h264', bitrate: 8_000_000, parallel: 1 });
  });

  it('resolves auto to h264', () => {
    expect(resolveConfig(parseProject({ fps: 30, scenes: ['a.html'] }), { codec: 'auto' }, 8).codec).toBe('h264');
  });

  it('clamps parallel to at least 1', () => {
    expect(resolveConfig(project, { parallel: 0 }, 8).parallel).toBe(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/core/test/config.test.ts`
Expected: FAIL — cannot resolve `../src/config`.

- [ ] **Step 3: Implement**

`packages/core/src/config.ts`
```ts
import { availableParallelism } from 'node:os';
import type { Project } from './project';

export type Codec = 'h264' | 'hevc' | 'prores4444';
export interface RenderOverrides {
  fps?: number;
  scale?: number;
  codec?: Codec | 'auto';
  bitrate?: number;
  parallel?: number;
}
export interface RenderConfig {
  fps: number;
  scale: number;
  codec: Codec;
  bitrate?: number;
  parallel: number;
}

export function resolveConfig(
  project: Project,
  overrides: RenderOverrides,
  cpuCount = availableParallelism()
): RenderConfig {
  const chosen = overrides.codec ?? project.codec ?? 'h264';
  const codec: Codec = chosen === 'auto' ? 'h264' : chosen;
  return {
    fps: overrides.fps ?? project.fps,
    scale: overrides.scale ?? 2,
    codec,
    bitrate: overrides.bitrate,
    parallel: Math.max(1, overrides.parallel ?? Math.min(3, cpuCount))
  };
}
```
Add `export * from './config';` to `packages/core/src/index.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/core/test/config.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core
git commit -m "feat(core): resolve render config"
```

---

## Task 2: Bounded concurrency helper

**Files:**
- Create: `packages/engine/src/pool.ts`
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/test/pool.test.ts`

**Interfaces:**
- Produces: `mapConcurrent<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]>` — results in input order; at most `limit` in flight.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/pool.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { mapConcurrent } from '../src/pool';

describe('mapConcurrent', () => {
  it('keeps input order even when tasks finish out of order', async () => {
    const delays = [40, 5, 20, 1];
    const out = await mapConcurrent(delays, 2, async (ms, i) => {
      await new Promise((r) => setTimeout(r, ms));
      return i;
    });
    expect(out).toEqual([0, 1, 2, 3]);
  });

  it('never runs more than the limit at once', async () => {
    let active = 0;
    let peak = 0;
    await mapConcurrent([1, 2, 3, 4, 5], 2, async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
    });
    expect(peak).toBeLessThanOrEqual(2);
  });

  it('clamps a non-positive limit to 1', async () => {
    await expect(mapConcurrent([1, 2], 0, async (x) => x)).resolves.toEqual([1, 2]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/engine/test/pool.test.ts`
Expected: FAIL — cannot resolve `../src/pool`.

- [ ] **Step 3: Implement**

`packages/engine/src/pool.ts`
```ts
export async function mapConcurrent<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const size = Math.max(1, Math.floor(limit));
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return results;
}
```
Add `export * from './pool';` to `packages/engine/src/index.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/engine/test/pool.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/engine
git commit -m "feat(engine): add bounded concurrency helper"
```

---

## Task 3: H.264 / HEVC selection with capability gating

**Files:**
- Modify: `packages/engine/src/runtime.ts` (`ENCODER_SCRIPT`)
- Modify: `packages/engine/src/encode.ts`
- Modify: `packages/engine/src/errors.ts`
- Test: `packages/engine/test/codec.test.ts`
- Test: `packages/engine/test/encode-hevc.int.test.ts`

**Interfaces:**
- Consumes: `SceneHandle`.
- Produces: `type VideoCodec = 'h264' | 'hevc'`; `videoCodec(codec: VideoCodec, width: number, height: number, fps: number): string`; `interface EncodeOptions { fps: number; codec?: VideoCodec; bitrate?: number }`; `encodeScene(scene, opts): Promise<EncodedVideo>`; `UnsupportedCodecError`.

- [ ] **Step 1: Write the failing tests**

`packages/engine/test/codec.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { videoCodec } from '../src/encode';

describe('videoCodec', () => {
  it('maps h264 levels by resolution and fps', () => {
    expect(videoCodec('h264', 1280, 720, 30)).toBe('avc1.42001f');
    expect(videoCodec('h264', 1920, 1080, 30)).toBe('avc1.420028');
    expect(videoCodec('h264', 1920, 1080, 60)).toBe('avc1.42002a');
  });

  it('maps hevc levels by resolution and fps', () => {
    expect(videoCodec('hevc', 1280, 720, 30)).toBe('hvc1.1.6.L93.B0');
    expect(videoCodec('hevc', 1920, 1080, 30)).toBe('hvc1.1.6.L120.B0');
    expect(videoCodec('hevc', 3840, 2160, 30)).toBe('hvc1.1.6.L150.B0');
  });
});
```

`packages/engine/test/encode-hevc.int.test.ts`
```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run packages/engine/test/codec.test.ts` and `npm run test:int -- packages/engine/test/encode-hevc.int.test.ts`
Expected: FAIL — `videoCodec` is not exported; `encodeScene` does not exist.

- [ ] **Step 3: Implement**

Add to `packages/engine/src/errors.ts`:
```ts
export class UnsupportedCodecError extends Error {
  constructor(public readonly codec: string) {
    super(`This browser cannot encode ${codec}. Try --codec h264.`);
    this.name = 'UnsupportedCodecError';
  }
}
```

In `ENCODER_SCRIPT`, generalize the configure options and gate on support. Pass `container` (`'avc' | 'hevc'`), call `await EncoderCtor.isConfigSupported(config)` before encoding, and return `{ unsupported: true }` when unsupported. On the success path return `{ chunks, error: null, unsupported: false }`.

In `encode.ts`:
```ts
export type VideoCodec = 'h264' | 'hevc';
export interface EncodedVideo { codec: VideoCodec; ... }
export function videoCodec(codec: VideoCodec, width: number, height: number, fps: number): string
export async function encodeScene(scene: SceneHandle, opts: EncodeOptions): Promise<EncodedVideo>
export async function encodeSceneToH264(scene, opts: { fps; bitrate? }): Promise<EncodedVideo> {
  return encodeScene(scene, { ...opts, codec: 'h264' });
}
```
`videoCodec` uses the existing H.264 level function and a parallel HEVC level function (`L93.B0` ≤720p30, `L120.B0` ≤1080p30, `L150.B0` otherwise).

If the page reports `unsupported`, throw `UnsupportedCodecError(codec)`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run packages/engine/test/codec.test.ts` and `npm run test:int -- packages/engine/test/encode-hevc.int.test.ts` → PASS (HEVC either encodes or throws the typed error).

- [ ] **Step 5: Commit**

```bash
git add packages/engine
git commit -m "feat(engine): support h264 and hevc with capability gating"
```

---

## Task 4: Parallel scene rendering

**Files:**
- Modify: `packages/cli/src/commands/render.ts`
- Test: `packages/cli/test/render-parallel.int.test.ts`

**Interfaces:**
- Consumes: `resolveConfig`, `mapConcurrent`, `encodeScene`.
- Produces: `renderCommand` accepts `codec`, `bitrate`, `parallel`; still returns the output path.

- [ ] **Step 1: Write the failing test**

`packages/cli/test/render-parallel.int.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { renderCommand } from '../src/commands/render';
import { probe } from '@moylabs/engine';

describe('renderCommand parallel', () => {
  it('renders multiple scenes in parallel with the same output', async () => {
    const project = resolve(import.meta.dirname, '../../../example');
    const out = join(mkdtempSync(join(tmpdir(), 'moylabs-p-')), 'demo.mp4');
    await renderCommand({ project, out, scale: 1, parallel: 2 }, { out: () => {}, err: () => {} });
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.frames).toBe(30);
    expect(info.hasAudio).toBe(true);
  }, 120000);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:int -- packages/cli/test/render-parallel.int.test.ts`
Expected: FAIL — `parallel` is ignored (or the option type is rejected).

- [ ] **Step 3: Implement**

In `render.ts`:
- Resolve config with `resolveConfig(project, { scale, codec, bitrate, parallel })`.
- Use `mapConcurrent(scenes, config.parallel, async (scene) => { const session = await launchChrome(); try { openScene; encodeScene; muxH264 } finally { session.close(); } })`.
- Collect `{ part, width, height }` per index; after all render, verify all widths/heights match the first, else throw the existing "same width and height" error.
- Start the static server once; close it in `finally`; if any scene throws, `mapConcurrent` rejects and the server closes. Per-scene sessions close in their own `finally`.
- Keep concat order = scene order.

Update `RenderArgs` with `codec?: 'h264' | 'hevc'`, `bitrate?: number`, `parallel?: number`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:int -- packages/cli/test/render-parallel.int.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli
git commit -m "feat(cli): render scenes in parallel"
```

---

## Task 5: CLI flags

**Files:**
- Modify: `packages/cli/src/cli.ts`
- Test: `packages/cli/test/render-args.test.ts`

**Interfaces:**
- Produces: `--parallel`, `--codec`, `--bitrate` forwarded to `renderCommand`.

- [ ] **Step 1: Write the failing test**

`packages/cli/test/render-args.test.ts`
```ts
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/commands/render', () => ({
  renderCommand: vi.fn(async () => 'out.mp4')
}));
import { renderCommand } from '../src/commands/render';
import { runCli } from '../src/cli';

describe('render flags', () => {
  it('forwards parallel, codec, and bitrate', async () => {
    await runCli(['render', 'example', 'out.mp4', '--parallel', '2', '--codec', 'hevc', '--bitrate', '9000000'], {
      out: () => {},
      err: () => {}
    });
    expect(renderCommand).toHaveBeenCalledWith(
      expect.objectContaining({ parallel: 2, codec: 'hevc', bitrate: 9000000 }),
      expect.anything()
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/cli/test/render-args.test.ts`
Expected: FAIL — the mock receives no `parallel`/`codec`/`bitrate`.

- [ ] **Step 3: Implement**

Add `--parallel`, `--codec`, `--bitrate` to `VALUE_FLAGS` and forward them in the `render` branch (`parallel: Number(flag(...)) || undefined`, `codec: flag(...) as 'h264' | 'hevc' | undefined`, `bitrate: Number(flag(...)) || undefined`). Note: `codec` also accepts `auto`/`prores4444` in the type; leave those for Plan 02b and let `resolveConfig` reject unsupported ones.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/cli/test/render-args.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli
git commit -m "feat(cli): forward codec, bitrate, and parallel flags"
```

---

## Task 6: Docs and acceptance

**Files:**
- Modify: `README.md` (CLI flags, status)
- Modify: `ROADMAP.md` (M2a done, M2b next)
- Modify: `docs/planning/task_plan.md`, `docs/planning/progress.md`

- [ ] **Step 1: Document the flags and parallel behavior**
- [ ] **Step 2: Run the full suite**

Run: `npm run typecheck; npm test; npm run test:int`
Expected: all green.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "docs: document m2 parallel render and codec flags"
```

---

## Deferred to Plan 02b

- `--only` and the frame cache.
- Scene transitions (glsl/layer).
- ProRes 4444 with alpha (needs a raw-frame → ffmpeg path, not WebCodecs).
