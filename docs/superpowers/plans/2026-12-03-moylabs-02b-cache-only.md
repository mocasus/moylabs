# moylabs M2b: `--only` + Frame Cache Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Reuse previously rendered scene parts and re-render only the requested scenes with `--only`.

**Architecture:** `@moylabs/core` validates `only` in `RenderConfig`. `@moylabs/engine` owns a content-addressed scene cache (`sha256(scene bytes + render config)`). `@moylabs/cli` plans which scenes to render vs reuse, renders misses in parallel into a temp dir, copies rendered parts into the cache, and concatenates the final MP4 in scene order.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md`

## Global Constraints

- A cache key must change when the scene file or `{fps, scale, codec, bitrate}` changes.
- `--only` never produces a partial video: non-selected scenes are reused from cache or rendered on a miss.
- Output scene order always follows `project.json`.
- Cache writes are atomic (temp file + rename) and the manifest is merged, not clobbered.
- Scene dimensions must still match across all parts.

## Review Focus

1. `--only` on a cold cache still yields a complete video. (Task 3)
2. Editing one scene re-renders only that scene. (Task 3)
3. Changing `codec`/`scale`/`fps`/`bitrate` invalidates the cache. (Task 1)
4. A corrupt/partial cache file is treated as a miss, not a crash. (Task 2)
5. Two concurrent renders of the same project do not corrupt the manifest. (Task 2)

---

## Task 1: `only` in RenderConfig

**Files:** `packages/core/src/config.ts`, `packages/core/test/config.test.ts`

- [ ] Test: `resolveConfig(project, { only: [2, 2, 1] })` → `only: [1, 2]`; omitted → `undefined`; `only: []` → `[]` (render nothing new, reuse everything) or treat empty as undefined. Decide: empty array means "no forced re-render" (same as undefined). Normalize/dedupe/sort.
- [ ] Implement `only?: number[]` in `RenderOverrides`/`RenderConfig`; filter to positive integers, dedupe, sort.
- [ ] Run tests; commit `feat(core): accept only in render config`.

## Task 2: Content-addressed scene cache

**Files:** `packages/engine/src/cache.ts`, `packages/engine/src/index.ts`, `packages/engine/src/errors.ts`, `packages/engine/test/cache.test.ts`

**Interfaces:**
```ts
interface CacheEntry { key: string; width: number; height: number; fps: number; codec: string }
function sceneKey(scenePath: string, config: { fps: number; scale: number; codec: string; bitrate?: number }): string
function readManifest(projectDir: string): Record<string, CacheEntry>
function mergeManifest(projectDir: string, entries: Record<string, CacheEntry>): void
function cachePartPath(projectDir: string, key: string): string
function storePart(source: string, projectDir: string, key: string): void
function isUsable(projectDir: string, entry: CacheEntry): boolean
```

- [ ] Tests: key is stable; changes with file bytes/config; `readManifest` returns `{}` for missing or invalid JSON; `mergeManifest` keeps existing entries and writes atomically; `isUsable` false when the part file is missing or empty.
- [ ] Implement with `node:crypto`, `node:fs`, `node:path`. Manifest at `<projectDir>/.moylabs/cache/manifest.json`; parts at `<projectDir>/.moylabs/cache/<key>.mp4`.
- [ ] Run tests; commit `feat(engine): add content-addressed scene cache`.

## Task 3: Plan and use the cache in `render`

**Files:** `packages/cli/src/commands/render.ts`, `packages/cli/test/render-cache.int.test.ts`

- [ ] Test (integration, copy `example/` to a temp project):
  - First render: `{ rendered: [1, 2], reused: [] }`.
  - Second render: `{ rendered: [], reused: [1, 2] }`; output still 30 frames + audio.
  - Edit scene 2: `{ rendered: [2], reused: [1] }`.
  - `only: [2]` after a warm cache: `{ rendered: [2], reused: [1] }`.
  - `only: [2]` on a cold cache: both scenes end up in the output.
- [ ] Implement: compute keys, read manifest, `planRender` (selected or missing → render; cached → reuse), render misses with `mapConcurrent` into a temp dir, `storePart` for each rendered scene, merge the manifest, validate dimensions, concat in scene order.
- [ ] `renderCommand` returns `{ out: string; rendered: number[]; reused: number[] }` (1-based scene numbers). Update the CLI branch (it ignores the return).
- [ ] Run tests; commit `feat(cli): reuse cached scenes and support only`.

## Task 4: CLI `--only`

**Files:** `packages/cli/src/cli.ts`, `packages/cli/test/render-args.test.ts`

- [ ] Test: `--only 2,3` forwards `only: [2, 3]`.
- [ ] Parse comma-separated positive integers; add `--only` to `VALUE_FLAGS`.
- [ ] Run tests; commit `feat(cli): forward only flag`.

## Task 5: Docs and acceptance

**Files:** `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `docs/planning/task_plan.md`, `docs/planning/progress.md`

- [ ] Document `--only` and the cache location (`.moylabs/cache`).
- [ ] Run `npm run typecheck; npm test; npm run test:int` → green.
- [ ] Commit `docs: document only and the scene cache`.

## Deferred

- Transitions (glsl/layer).
- ProRes 4444 with alpha (raw-frame → ffmpeg path).
