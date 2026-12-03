# moylabs M7c: Footage (mediabunny)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** A `video` layer draws the decoded footage frame at the scene time `t`, using mediabunny in the page and the same `renderAt(t)` runtime.

**Architecture:** The runtime lazily dynamic-imports `/moylabs-media.mjs` (the self-contained mediabunny ESM bundle). The engine and app servers serve that file from `node_modules/mediabunny/dist/bundles/mediabunny.mjs`. The runtime fetches each clip, wraps it in a `BlobSource` (the dev server has no HTTP Range support), builds a `CanvasSink`, and draws `getCanvas(start + t)` before drawing the layer. `render` becomes async; the engine already awaits `renderAt`, and the studio preview awaits too.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md` (§8 M7, §9)

## Global Constraints

- The frozen page contract is unchanged (`renderAt` may be async, and the engine already awaits it).
- Local-first: no CDN; mediabunny is served from the installed package.
- A model without a `video` layer never loads mediabunny.
- Missing/undecodable footage degrades to "draw nothing" and never rejects `ready`.
- TypeScript strict; no `any` in exported signatures.

## Review Focus

1. A `video` layer draws the frame for `start + t`, not the raw `t`. (Tasks 1–2)
2. The frame is drawn inside the layer's transform, camera, and timing. (Task 2)
3. A model with no video never fetches `/moylabs-media.mjs`. (Task 2)
4. Missing footage or an unsupported codec leaves the frame empty and never hangs `ready`. (Task 2)
5. Existing model/image/sprite renders are unchanged by the async `render`. (Task 4)

---

## Task 1: Video layer schema + time helper + vendor route

**Files:** `packages/sdk/src/{model,media}.ts`, `packages/app/src/model-ops.ts`, `packages/engine/src/server.ts`, `packages/app/src/server.ts`, `packages/app/vite.config.ts`, tests.

- [ ] `videoTime(t, start)` unit tests; `parseSceneModel` accepts `type: "video"`; `addLayerTo(model,'video')` is a video layer.
- [ ] Add `'video'` to `LayerType`/schema, the `video` default, and `videoTime`.
- [ ] Engine + app servers serve `GET /moylabs-media.mjs` from `mediabunny/dist/bundles/mediabunny.mjs`; Vite dev proxies it.
- [ ] Commit `feat(sdk): add video layers and serve mediabunny`.

---

## Task 2: Async footage decode in the runtime

**Files:** `packages/sdk/src/{runtime,page}.ts`, `packages/app/studio/src/{components/Preview.tsx,env.d.ts}`, `packages/cli/test/render-video.int.test.ts`

- [ ] Integration test: generate a 20×20 1s MP4 (red 0–0.5s, blue 0.5–1s) with ffmpeg, render a `video` layer at `t=0.2` (red) and `t=0.8` (blue).
- [ ] Runtime: lazy `media()` import; fetch clip → `BlobSource` → `Input` → `CanvasSink`; `preload` loads videos; `render` awaits `collectFrames` and draws each inside the layer transform; async `renderAt`; missing/unsupported → nothing.
- [ ] Studio `Preview` awaits `render` and ignores stale results; `window.__moylabsModel.render` may return a promise.
- [ ] Commit `feat(sdk): decode footage with mediabunny`.

---

## Task 3: Studio video support

**Files:** `packages/app/studio/src/components/{LayerTree,Inspector}.tsx`, tests.

- [ ] Add Video button (`add-video`); inspector shows `prop-src` + `prop-start` for `video`.
- [ ] Commit `feat(studio): add video layers`.

---

## Task 4: Docs and acceptance

- [ ] README/skill/changelog; ROADMAP marks M7 shipped if no gaps remain (note the BlobSource memory cost).
- [ ] `npm run typecheck; npm test; npm run build:studio; npm run test:int` → green.
- [ ] Commit `docs: document footage`.
