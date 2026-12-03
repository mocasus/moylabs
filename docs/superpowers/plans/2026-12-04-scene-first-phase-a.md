# Scene-First Review Loop — Phase A Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the viewer a scene-first review surface: scene-keyed notes, model-scene preview, and `edit --scene N`.

**Architecture:** The viewer server compiles model scenes with `buildModelPage()` and serves them at `/__model`; the browser selects that URL for `.model.json` scenes. Selection storage moves to a scene-keyed v2 file with a v1 read fallback. The CLI opens the viewer at a requested scene.

**Tech Stack:** TypeScript, Node HTTP, Playwright, Vitest, vanilla viewer JS.

**Spec:** `docs/superpowers/specs/2026-12-04-scene-first-tts-vfx-design.md`

## Global Constraints

- Node.js >= 24; Chrome/Chromium; `ffmpeg`/`ffprobe`.
- TypeScript strict; no `any` in exported signatures.
- The scene contract is frozen.
- Canvas dimensions stay even integers.
- Rendering never requires the network.
- VFX and dialogue are out of scope for Phase A.

## Review Focus

- A v1 `selection.json` must still load after the v2 migration; losing existing notes is the worst failure.
- Switching scenes must not write scene A's marks into scene B.
- A `.model.json` scene must show its canvas, not the raw JSON text.
- `edit --scene 3` must open scene 3, not always scene 1.
- A missing or unknown scene index must fall back safely, not crash the viewer.

---

### Task 1: Scene-keyed selection storage

**Files:**
- Modify: `packages/app/src/selection.ts`
- Test: `packages/app/test/selection.test.ts`
- Modify: `packages/app/src/server.ts`
- Test: `packages/app/test/server.int.test.ts`

**Interfaces:**
- Produces: `SceneSelectionSchema`, `SelectionFileSchema`, `readSelection(projectDir)`, `writeSelection(projectDir, file)`, `selectionFor(file, scene)`, `setSceneSelection(file, scene, value)`.
- `SelectionFile` shape: `{ version: 2, project: string, scenes: Record<string, { frame: number; time: number; marks: Mark[] }> }`.

- [ ] **Step 1: Write failing schema tests**

```ts
it('reads a v1 selection as one scene', () => {
  const file = parseSelectionFile({ project: 'project.json', scene: 'scenes/a.html', frame: 4, time: 0.13, marks: [] });
  expect(file.scenes['scenes/a.html']).toMatchObject({ frame: 4, time: 0.13 });
});

it('keeps marks separate per scene', () => {
  let file = parseSelectionFile({ version: 2, project: 'project.json', scenes: {} });
  file = setSceneSelection(file, 'a', { frame: 0, time: 0, marks: [] });
  file = setSceneSelection(file, 'b', { frame: 3, time: 0.1, marks: [] });
  expect(selectionFor(file, 'a')?.frame).toBe(0);
  expect(selectionFor(file, 'b')?.frame).toBe(3);
});
```

- [ ] **Step 2: Run the tests to fail**

Run: `npx vitest run packages/app/test/selection.test.ts`
Expected: FAIL because the v2 helpers do not exist.

- [ ] **Step 3: Implement the v2 schemas and helpers**

Keep `MarkSchema` unchanged. Add `SceneSelectionSchema` and `SelectionFileSchema`. `parseSelectionFile` accepts v1 or v2; v1 maps to `scenes[scene]`. `readSelection` returns a v2 file (empty scenes if missing). `writeSelection` writes v2 atomically.

- [ ] **Step 4: Update the server API**

`GET /api/selection?scene=<path>` returns `{ project, scene, ...selectionFor(file, scene) }` or an empty scene object. `POST /api/selection` requires `scene` in the body and calls `setSceneSelection`. Snapshot names include the scene and frame as before.

- [ ] **Step 5: Add server tests**

Use two scenes; POST notes for `scenes/a.html`, POST notes for `scenes/b.html`, GET each by `?scene=`, assert both survive. Also write a v1 file and assert GET still returns its marks.

- [ ] **Step 6: Run tests to pass**

Run: `npx vitest run packages/app/test/selection.test.ts packages/app/test/server.int.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add packages/app/src/selection.ts packages/app/src/server.ts packages/app/test/selection.test.ts packages/app/test/server.int.test.ts
git commit -m "feat: store review notes per scene"
```

---

### Task 2: Serve and load model scenes in the viewer

**Files:**
- Modify: `packages/app/src/server.ts`
- Modify: `packages/app/public/app.js`
- Test: `packages/app/test/server.int.test.ts`
- Test: `packages/app/test/viewer-ui.int.test.ts`

**Interfaces:**
- `GET /__model?scene=<path>` returns `buildModelPage(model)` as HTML.
- `app.js` uses `/__model?scene=...` for `.model.json` scenes and the direct path for freeform scenes.

- [ ] **Step 1: Write the failing server test**

Create `scenes/hero.model.json` with a 320×180 canvas, duration 1, one text layer. Assert `GET /__model?scene=scenes/hero.model.json` is 200 HTML containing `<canvas id="c"` and the text layer, and `GET /__model?scene=scenes/a.html` is 400.

- [ ] **Step 2: Run the test to fail**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/server.int.test.ts`
Expected: FAIL with 404 for `/__model`.

- [ ] **Step 3: Implement the route**

Import `buildModelPage` from `@moylabs/sdk`. Reuse `modelFile()` validation, parse the JSON with `parseSceneModel`, and return `buildModelPage(model)` with `content-type: text/html; charset=utf-8` and `cache-control: no-store`. Wrap invalid models in the existing 400 error shape.

- [ ] **Step 4: Update `app.js` scene source**

Add `sceneSrc(scene, atTime)`:
```js
if (scene.endsWith('.model.json')) return '/__model?scene=' + encodeURIComponent(scene) + '&v=' + Date.now();
return '/' + scene + '?t=' + Number(atTime).toFixed(3) + '&v=' + Date.now();
```
Use it in `loadScene`.

- [ ] **Step 5: Extend the viewer UI test**

Add a model scene to the temp project, load it from the sidebar, assert `#time` contains `/ 1.00s` and the iframe document has a canvas (not a JSON body). Run:
`npx vitest run --config vitest.integration.config.ts packages/app/test/viewer-ui.int.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/app/src/server.ts packages/app/public/app.js packages/app/test/server.int.test.ts packages/app/test/viewer-ui.int.test.ts
git commit -m "feat: preview model scenes in the viewer"
```

---

### Task 3: Per-scene notes in the viewer

**Files:**
- Modify: `packages/app/public/app.js`
- Test: `packages/app/test/viewer-ui.int.test.ts`

**Interfaces:**
- `fetchSelection(scene)` calls `/api/selection?scene=<encoded>`.
- `save()` posts the current `state.scenes[state.index]` as `scene`.

- [ ] **Step 1: Write the failing UI test**

Use a model or freeform project with two scenes. Leave a point note on scene 1, switch to scene 2, leave a box note, switch back to scene 1, and assert the scene 1 note is still in the list and the scene 2 note is absent. Assert the API has one mark under each scene key.

- [ ] **Step 2: Run the test to fail**

Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/viewer-ui.int.test.ts`
Expected: FAIL because scene 2 replaces scene 1's marks.

- [ ] **Step 3: Pass the scene through fetch and save**

Change `fetchSelection()` to take the scene path and call `/api/selection?scene=...`. In `save()`, include `scene: state.scenes[state.index]`. Do not change the mark UI.

- [ ] **Step 4: Run the test to pass**

Run the same command; expected PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/app/public/app.js packages/app/test/viewer-ui.int.test.ts
git commit -m "feat: keep viewer notes per scene"
```

---

### Task 4: Open the viewer at a scene

**Files:**
- Modify: `packages/cli/src/cli.ts`
- Modify: `packages/app/public/app.js`
- Test: `packages/cli/test/viewer-args.test.ts`
- Test: `packages/app/test/viewer-ui.int.test.ts` (or a focused unit test for index parsing)

**Interfaces:**
- `moylabs edit <project> --scene <n>` opens `<viewer-url>?scene=<n>`.
- `app.js` reads `new URLSearchParams(location.search).get('scene')` and loads that zero-based index after `buildScenes()`.

- [ ] **Step 1: Write the failing test**

For CLI, extract `viewerUrl(url, sceneArg)` or assert `openBrowser` receives `?scene=2` via a small exported helper. For the browser, test `?scene=1` loads the second scene.

- [ ] **Step 2: Run the test to fail**

Run: `npx vitest run packages/cli/test/viewer-args.test.ts` and the UI test.
Expected: FAIL because `--scene` is not parsed and the viewer always starts at 0.

- [ ] **Step 3: Implement**

Add `--scene` to `VALUE_FLAGS`, parse it in the `edit`/`start` branch, append `?scene=<n>` to the opened URL, and initialize `state.index` from the query. Clamp to `0..scenes.length-1`.

- [ ] **Step 4: Run tests to pass**

Run both commands; expected PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/cli.ts packages/app/public/app.js packages/cli/test/viewer-args.test.ts packages/app/test/viewer-ui.int.test.ts
git commit -m "feat: open the viewer at a requested scene"
```

---

### Task 5: Scene-first skill and guide copy

**Files:**
- Modify: `skills/moylabs/SKILL.md`
- Modify: `skills/moylabs/references/review-notes.md`
- Modify: `docs/guide.md`

**Interfaces:**
- The skill tells the agent to generate one scene, open `moylabs edit <project> --scene N`, read that scene's notes, and patch only that scene.
- The studio is described as optional.

- [ ] **Step 1: Update the skill workflow**

Replace the project-at-once review step with the scene loop. Mention per-scene notes and `--scene`.
- [ ] **Step 2: Update review notes reference**

Document the v2 `selection.json` shape and the scene key. Keep the v1 fallback note.
- [ ] **Step 3: Update the guide**

Add a “Scene-first review” subsection. State that the studio is optional.
- [ ] **Step 4: Run the skill tests**

Run: `npx vitest run packages/cli/test/skill.test.ts packages/cli/test/setup-uninstall.test.ts`
Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add skills/moylabs/SKILL.md skills/moylabs/references/review-notes.md docs/guide.md
git commit -m "docs: document the scene-first review loop"
```

---

## Phase A Acceptance

- `npx vitest run` passes.
- `npm run typecheck` passes.
- `npx vitest run --config vitest.integration.config.ts` passes.
- A v1 `selection.json` still loads.
- Two scenes keep separate notes.
- A model scene previews as a canvas.
- `edit --scene 2` opens scene 2.
