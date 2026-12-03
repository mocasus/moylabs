# moylabs M4: Model-First Scene SDK

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Author scenes as a structured model (`defineScene`) and render them through the frozen `renderAt(t)` contract.

**Architecture:** `@moylabs/sdk` owns the `SceneModel` schema, easing/keyframes, a browser runtime script, and a page builder. `render` writes a generated page for each `.model.json` scene and opens it like any other scene page, so preview, stills, and render share one renderer.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md`

## Global Constraints

- The model is JSON (`scene.model.json`) and validates before use.
- Layer types v1: `rect`, `ellipse`, `text`, `image`, `group`.
- Numeric props can be keyframed: `x`, `y`, `scale`, `rotation`, `opacity`.
- The generated page exposes `TOTAL`, `ready`, and `renderAt(t)`.
- Even canvas dimensions; images preload before `ready` resolves.

## Review Focus

1. A model with an odd canvas size fails the existing even-dimension guard. (Task 2)
2. An image that fails to load does not block `ready` forever. (Task 2)
3. Keyframes clamp before the first and after the last frame. (Task 1)
4. Two different model scenes generate different pages and do not clobber each other. (Task 3)
5. A malformed model fails with a validation error naming the file. (Task 3)

---

## Task 1: Model, easing, keyframes

**Files:** `packages/sdk/src/model.ts`, `packages/sdk/src/easing.ts`, `packages/sdk/test/easing.test.ts`

- [ ] Tests: linear midpoint; easeInOut midpoint; clamp before/after; zod rejects a missing canvas.
- [ ] Implement types, zod schema, `defineScene`, easing functions, and `valueAt`.
- [ ] Commit `feat(sdk): add scene model and keyframes`.

## Task 2: Browser runtime and page builder

**Files:** `packages/sdk/src/runtime.ts`, `packages/sdk/src/page.ts`, `packages/sdk/test/page.test.ts`

- [ ] Tests: `buildModelPage` contains `window.TOTAL`, `renderAt`, and the JSON; image preload resolves even on error; a runtime pixel check renders a blue rect on a cream background.
- [ ] Implement `MODEL_RUNTIME_SCRIPT` (preload + render with transforms, groups, keyframes) and `buildModelPage`.
- [ ] Commit `feat(sdk): add model runtime and page builder`.

## Task 3: Render model scenes

**Files:** `packages/sdk/src/page.ts` (`writeModelPage`), `packages/cli/src/commands/render.ts`, `packages/cli/test/render-model.int.test.ts`

- [ ] Test: a temp project with `scenes/intro.model.json` renders to a 320x180, 15-frame MP4; a pixel check shows the model drew.
- [ ] Implement `writeModelPage(projectDir, modelPath, index)` writing to `.moylabs/generated/scene-<index>.html`; `render` uses it for `kind === 'model'` scenes. Validation errors name the model file.
- [ ] Commit `feat(cli): render model scenes`.

## Task 4: Docs and acceptance

**Files:** `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `docs/planning/*`

- [ ] Document `scene.model.json`, `defineScene`, and that model scenes are preview/rendered by the same engine.
- [ ] Run `npm run typecheck; npm test; npm run test:int` → green.
- [ ] Commit `docs: document the scene model sdk`.
