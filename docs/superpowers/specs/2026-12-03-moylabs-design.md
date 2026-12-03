# moylabs — Design Spec

- **Status:** Approved (2026-12-03)
- **Repo:** `moylabs`
- **Reference product:** [staryone/motlab](https://github.com/staryone/motlab) · [motlab.dev](https://motlab.dev)
- **Differentiator:** a visual studio on top of code scenes (model-first authoring), which motlab does not have.

---

## 1. Intent

moylabs is a video engine where every scene is authored as data + code, rendered frame by frame in headless Chrome with WebCodecs, reviewed in a local viewer, and edited in a local visual studio. It targets **full feature parity with motlab** while adding the one thing motlab deliberately lacks: **a real visual authoring layer** so a non-coder can polish what an agent built, without giving up "scene is code."

Who it serves:
- Creators and developers who want agent-assisted motion graphics but also want to nudge timing, position, and style visually.
- Agents (Claude Code, Codex, Cursor, OpenCode, etc.) that write scenes from a folder of references and iterate on review notes.

Why now: motlab proved the engine (fast in-page encode, review viewer, agent skills) but its authoring loop is review-only. The gap between "agent writes code" and "human refines the result" is the product opportunity.

## 2. Goals

1. **Parity core:** `project.json`, scene page contract, headless render (WebCodecs + ffmpeg), CLI, local viewer with frame notes (`selection.json`), live reload, history/versions, export 720p–4K and ProRes 4444 with alpha, audio muxing, transitions and overlays.
2. **Model-first authoring:** a `defineScene` SDK compiles a structured scene model to the same `renderAt(t)` contract the engine already renders. The studio edits the model; agents edit the model and code; both produce identical frames.
3. **Visual studio v1:** inspector, timeline, canvas drag/resize/rotate, keyframes, add/remove/reorder layers, text editing, undo/redo, save.
4. **Interop:** import existing motlab projects (freeform `.html` scenes) and render them unchanged. Freeform scenes open read-only in the studio.
5. **Agent skill:** one `moylabs` skill (SKILL.md + references + scripts) that builds scenes from references and reads `selection.json` notes.
6. **Engineering quality:** TypeScript strict, TDD for core logic, cross-platform CI (Windows/macOS/Linux), deterministic frames.

## 3. Non-goals (v1)

- Cloud or hosted rendering. moylabs is local-first; no backend service.
- Real-time multiplayer or cloud comments/approvals.
- AI image or video generation.
- Native mobile app (a responsive viewer is enough).
- A public plugin marketplace.

## 4. Anti-goals

- Not a full NLE for live-action editing.
- Not a Figma clone. Visual editing is scoped to the scene model, not arbitrary design tooling.
- Not a second renderer. The studio preview and the engine must share one runtime.

## 5. Constraints

- Node.js >= 24.
- Google Chrome or Chromium available; `ffmpeg` and `ffprobe` on `PATH`.
- Windows, macOS, and Linux.
- The scene page contract (`<canvas id="c">`, `window.renderAt(t)`, `window.TOTAL`, `window.ready`, optional `window.EVENTS`, `?t=`, `?scale=`, `window.SCENE_START`) is **frozen** so motlab projects render unchanged.
- Canvas width and height must be even (H.264/HEVC requirement).
- Local-first: no network calls are required to render.

## 6. Approaches considered

| Approach | What it means | Verdict |
|---|---|---|
| **Model-first (chosen)** | Scene = `scene.model.json` + optional `scene.ts` logic. SDK compiles to `renderAt(t)`. Studio edits JSON; agents edit JSON + code. Freeform HTML is an escape hatch. | Chosen: safe round-trip (JSON, not AST), one renderer, agent + studio share the model, parity preserved. |
| Code-first (AST) | Scenes stay freeform code; studio parses and rewrites the AST. | Rejected: fragile round-trip (formatting, comments, logic), limited studio, slowest to build. |
| IR + full codegen | Studio owns an IR; code is generated output. | Rejected: code becomes a build artifact, agents must learn IR, risk of a second renderer diverging from the engine. |

## 7. Architecture

### 7.1 One renderer

`compileScene(model, logic) → createScene({ renderAt, TOTAL, ready, EVENTS })`. The studio preview, the viewer, and the headless engine all drive the same `renderAt(t)`. There is no parallel implementation to drift.

```
project.json
  └─ scenes[] ──┬─ model scene:  scene.model.json (+ scene.ts) ──► compileScene() ──► page contract
                └─ freeform scene: scene.html (its own renderAt) ──► page contract

page contract { renderAt(t), TOTAL, ready, EVENTS }
  ├─ engine: static server → headless Chrome → runtime steps frames
  │           → VideoEncoder (WebCodecs) → MP4 part → ffmpeg join + audio + color tags
  └─ app:    <iframe> scene + WebAudio + timeline
              ├─ Viewer: marks (click/box/pencil/range) → selection.json
              └─ Studio: inspector + timeline + canvas handles → writes scene.model.json
```

### 7.2 Packages (npm workspaces, TypeScript)

```
moylabs/
  packages/
    core/     # project + scene model, zod schemas, keyframes/easing, timeline math, compile → contract
    sdk/      # defineScene, layer helpers, keyframe helpers, public types
    engine/   # Playwright browser driver, page runtime, WebCodecs encode, ffmpeg, codecs, cache, workers
    cli/      # command parsing + server bootstrap
    app/      # viewer + studio (React + Vite), shared preview/timeline components
  skills/
    moylabs/          # SKILL.md, references/, scripts/
    moylabs-assets/   # later milestone
    moylabs-styles/   # later milestone
  example/
  docs/
  test/               # cross-package integration/e2e fixtures
  AGENTS.md
  DESIGN.md
  package.json        # npm workspaces root
```

Dependency direction: `core ← sdk ← (engine, app, cli)`. No cycles. `engine` must not import `app`.

### 7.3 Scene model (v1)

```ts
interface SceneModel {
  version: 1;
  canvas: { width: number; height: number }; // even numbers
  fps: number;
  duration: number;                            // seconds
  background?: Fill;
  layers: Layer[];
  markers?: { name: string; t: number }[];
}

type LayerType = 'rect' | 'ellipse' | 'text' | 'image' | 'video' | 'group' | 'svg' | 'custom';

interface Layer {
  id: string;
  name?: string;
  type: LayerType;
  visible?: boolean;
  locked?: boolean;
  opacity?: number;
  transform?: { x?: number; y?: number; scaleX?: number; scaleY?: number; rotation?: number; anchorX?: number; anchorY?: number };
  timing?: { in?: number; out?: number };
  keyframes?: Record<string, Keyframe[]>;      // property name -> keyframes
  // type-specific props: fill, stroke, font, content, src, children, codeModule...
  children?: Layer[];                           // group
  codeModule?: string;                          // custom layer renderer path
}

interface Keyframe { t: number; value: number | string; ease?: EaseName | [number, number, number, number]; }
```

- The model is JSON (`scene.model.json`) so the studio round-trips safely.
- `scene.ts` is optional logic: it registers custom layer renderers and dynamic bindings keyed by layer id. The studio never parses TypeScript.
- `custom` layers and freeform `.html` pages are the escape hatches for logic the model cannot express.

### 7.4 Data flow

1. `project.json` → validated by `core` (zod) → ordered scene list + audio tracks.
2. Each scene resolves to either a model scene or a freeform page.
3. Model scenes compile through `sdk`/`core` to the page contract.
4. `engine` serves the project directory over local HTTP, opens each scene in headless Chrome, waits for `window.ready`, and steps frames with the injected runtime.
5. Encoded chunks are muxed (in-page MP4 muxer or raw Annex-B + ffmpeg) into scene parts, then ffmpeg concatenates parts, applies color tags, and muxes audio into `out/<name>.mp4`.
6. `app` serves the viewer/studio: iframes of the real pages, WebAudio, a shared timeline, and model editing that writes back `scene.model.json`.

### 7.5 Tech stack

- **Language/build:** TypeScript (strict), npm workspaces, `tsup` for package builds, `tsx` for dev.
- **Validation:** `zod` for `project.json` and `SceneModel`.
- **CLI:** `commander`.
- **Browser driver:** Playwright (bundled Chromium for tests; installed Chrome/Chromium in production via `CHROME` or auto-detect).
- **Media:** WebCodecs `VideoEncoder` in-page; `mediabunny` for decoding footage (later milestone); `ffmpeg`/`ffprobe` via `child_process` for muxing, concat, color tags, audio.
- **App:** React 19 + Vite + Zustand; shared timeline/preview components between viewer and studio.
- **Tests:** Vitest (unit), Playwright (integration/e2e). `node:test` is an acceptable fallback if Vitest proves heavy.

## 8. Parity matrix

| motlab capability | moylabs milestone |
|---|---|
| `project.json`, scene page contract, `stills`/`video`/`events` | M1 |
| Headless render, WebCodecs encode, ffmpeg mux, audio, color tags | M1 |
| H.264/HEVC/ProRes 4444, `--qp`/`--bitrate`, parallel workers, `--only`, frame cache | M2 |
| Transitions (glsl/layer/css), overlays | M2 |
| Viewer: `start`/`edit`/`stop`, iframes, timeline zoom/step, WebAudio, marks (click/box/pencil/range), `selection.json` + images, live reload, `working`, history/versions, dark mode, phone layout, domain + password | M3 |
| Scene model + SDK + compile to contract + freeform import | M4 |
| **Studio v1 (differentiator)**: inspector, timeline editing, canvas drag/resize/rotate, keyframes, add/remove/reorder, text editing, undo/redo, save | M5 |
| Agent skill `moylabs` + references + scripts; motlab project import | M6 |
| Footage decode (Mediabunny), camera, comp (light/grain), sprite/sprite stacks | M7 |
| Depth layers, beats detection, cut pauses/captions, matte, tracking, Blender camera solve | M8 |
| `moylabs-assets` (2D/3D/Blender) and `moylabs-styles` skills | M9 |
| `setup`/`update`/`uninstall`/`doctor`, npm publish, 3-OS CI, docs, example, bench | M10 |
| Marketing site `moylabs.dev` | M11 (after engine) |

**Parity Complete = end of M10.** The studio differentiator is intentionally front-loaded (M4–M5) so the model-first architecture is proven early.

## 9. Testing strategy (TDD)

- **Unit (strict TDD):** project/scene schema, keyframe + easing math, timeline mapping, compile output, CLI argument parsing, ffmpeg command building, `selection.json` serialization, history.
- **Integration:** render a tiny scene → MP4; assert frame count, dimensions, codec, audio presence with `ffprobe`; compare sampled frames with SSIM.
- **E2E (Playwright):** `new → render`, `start → mark → selection.json`, `studio edit → save → render matches golden`.
- **Determinism:** render the same frame twice → identical bytes; render in CI with software rendering (no GPU).
- **Failure cases:** odd canvas size, missing audio file, `renderAt` throwing, missing Chrome/ffmpeg → actionable errors naming the file/line/frame.

## 10. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Studio scope creep into an NLE | Lock v1 to the layer/keyframe subset in §7.3; advanced effects later. |
| Preview differs from render | One runtime; golden/SSIM tests in CI from M1. |
| WebCodecs/Chrome variance | Encoder capability probe + software fallback + `doctor`. |
| Model too rigid | `custom` layer + freeform `.html` escape hatch. |
| Cross-platform regressions | CI matrix from M0. |
| Scope | Parity matrix gates every milestone; one detailed plan per milestone. |

## 11. Decisions

| Decision | Rationale |
|---|---|
| Repo and CLI binary: `moylabs` | User choice. |
| npm scope `@moylabs/*` | Clean package boundaries. |
| License: MIT OR Apache-2.0 | Matches motlab; permissive. |
| Model = `scene.model.json` + optional `scene.ts` | Studio round-trips JSON; logic stays in code. |
| Studio is local-first, no backend | Keeps v1 feasible; cloud was explicitly not chosen. |
| Website `moylabs.dev` after engine (M11) | Engine parity is the priority. |
| Playwright over hand-rolled CDP | Robust Chrome control + testable; acceptable dependency cost. |
| Raw Annex-B + ffmpeg mux for MVP, then optional in-page MP4 muxer | Lower risk first; matches a proven fallback path. |

## 12. Implementation plan index

Detailed, task-by-task plans live in `docs/superpowers/plans/`:

- [ ] `2026-12-03-moylabs-00-roadmap.md` — master roadmap, milestone acceptance, plan breakdown.
- [ ] `2026-12-03-moylabs-01-foundation-engine.md` — M0 + M1: monorepo, project model, page contract, headless render, encode, ffmpeg, CLI, e2e.
- [ ] M2 render scale-out + transitions — plan written when M1 is done.
- [ ] M3 viewer parity — plan written when M2 is done.
- [ ] M4 scene model + SDK — plan written when M3 is done.
- [ ] M5 studio — plan written when M4 is done.
- [ ] M6 skill + interop — plan written when M5 is done.
- [ ] M7–M11 advanced media, assets/styles, distribution, website — plans written per milestone.

Each plan must produce working, testable software on its own and follow the writing-plans format (TDD steps, exact interfaces, review focus).

