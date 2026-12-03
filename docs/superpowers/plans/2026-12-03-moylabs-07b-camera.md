# moylabs M7b: Camera

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add a model-level camera (position, zoom, rotation, numeric keyframes) to the shared runtime, and make the studio preview and canvas handles camera-aware.

**Architecture:** `@moylabs/sdk` gains `camera.ts` with pure `cameraAt`/`projectPoint`/`unprojectPoint`/`screenDeltaToModel` math and a `SceneModel.camera` schema. The runtime wraps the layer loop in the camera transform. The studio inspector edits the static camera; the canvas overlay projects layer boxes through the camera and unprojects pointer input.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md` (§7.3, §8 M7)

## Global Constraints

- Camera is model-level and additive; a model without `camera` renders exactly as before.
- Camera keyframes use the same numeric `Keyframe`/easing shape as layers.
- Pointer→model math is exact for pan, zoom, and rotation.
- TypeScript strict; no `any` in exported signatures.

## Review Focus

1. A model without a camera is pixel-identical to before. (Task 2)
2. `projectPoint` and `unprojectPoint` round-trip for pan, zoom, and rotation. (Task 1)
3. A keyframed camera moves the frame over time. (Task 1 math, Task 2 render)
4. Studio drag deltas are divided by zoom and rotated by camera rotation, so the layer follows the pointer. (Task 3)
5. The bbox sits on the projected layer position, not the raw model position. (Task 3)

---

## Task 1: Camera schema + math

**Files:** `packages/sdk/src/camera.ts`, `packages/sdk/src/model.ts`, `packages/sdk/src/{index,browser}.ts`, `packages/sdk/test/camera.test.ts`

**Interfaces:**
- `type Point = { x: number; y: number }`, `type Size = { width: number; height: number }`
- `cameraAt(camera: Camera | undefined, t: number): { x: number; y: number; zoom: number; rotation: number }`
- `projectPoint(point: Point, camera: CameraState, canvas: Size): Point`
- `unprojectPoint(point: Point, camera: CameraState, canvas: Size): Point`
- `screenDeltaToModel(delta: Point, camera: CameraState): Point`

- [ ] Tests: defaults (`x=0,y=0,zoom=1,rotation=0`); keyframed pan; project→unproject round-trip at zoom 2 + rotation 30; delta scaling `(20,0) → (10,0)` at zoom 2.
- [ ] Implement `camera.ts` and add `Camera` to the schema (`x`, `y`, `zoom>0`, `rotation`, `keyframes`), exported from `index`/`browser`.
- [ ] Commit `feat(sdk): add camera math and schema`.

---

## Task 2: Runtime camera transform

**Files:** `packages/sdk/src/runtime.ts`, `packages/cli/test/render-camera.int.test.ts`

- [ ] Test: a 200×100 model with a 20×20 rect at `(0,0)` and camera `{x:10,y:10,zoom:2}` draws the rect at the canvas center; without the camera, `(50,50)` is background.
- [ ] Implement: around the layer loop, `translate(cw/2,ch/2) → scale(zoom) → rotate(-rot) → translate(-x,-y)`; background before, comp after. Camera keyframes via `valueAt`.
- [ ] Commit `feat(sdk): render through a camera`.

---

## Task 3: Studio camera inspector + camera-aware overlay

**Files:** `packages/app/src/{model-ops,studio-store}.ts`, `packages/app/studio/src/components/{Inspector,CanvasOverlay}.tsx`, `packages/app/test/{model-ops.test.ts,studio-camera.int.test.ts}`

**Interfaces:** `updateCameraIn(model, patch): SceneModel`; store `updateCamera(patch)`. Inspector fields `cam-x`, `cam-y`, `cam-zoom`, `cam-rotation`.

- [ ] Unit test: `updateCameraIn` merges and preserves layers.
- [ ] E2E: a 200×100 model (rect at 60,50,20,20, camera `{x:50,y:50,zoom:2}`) selects the rect, drags from the projected center by +20 screen px, and the store x rises by 10 (not 20).
- [ ] Implement overlay projection/unprojection and delta conversion; add the camera inspector section.
- [ ] Commit `feat(studio): edit camera and drag on the projected canvas`.

---

## Task 4: Docs and acceptance

- [ ] README/skill/changelog: camera fields + example; ROADMAP keeps M7 in progress (footage remains).
- [ ] `npm run typecheck; npm test; npm run build:studio; npm run test:int` → green.
- [ ] Commit `docs: document the camera`.
