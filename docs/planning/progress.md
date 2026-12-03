# Progress Log

## Session: 2026-12-04 — scene-first Phase C

- Added `comp.effects` to the model schema: `vignette`, `blur`, `bloom`, `chromatic`, `scanlines`, `glitch`.
- Effects run in the shared SDK runtime after layers and before light/grain, so viewer, studio, and render match.
- Added deterministic seed/frame handling for glitch and schema defaults for every effect.
- Added the `moylabs-vfx` skill with recipes and guardrails.
- Tests: deterministic same-frame render + changed-frame integration; full unit suite green.

## Session: 2026-12-04 — scene-first Phase B

- Added `moylabs dialogue import/sync/check`: one full audio file plus SRT or ElevenLabs timing JSON.
- `dialogue sync --apply` writes `.moylabs/timeline.json`, sets model scene durations, and puts one voice track at `start: 0` while preserving music.
- Added the `moylabs-voice` skill and CLI/guide references.
- Viewer now reads the timeline and offsets global audio from the selected scene.
- Tests: typecheck clean; **144 unit**, **74 integration**; CI Windows/macOS/Ubuntu green.

## Session: 2026-12-04 — scene-first Phase A

- Approved the scene-first design: one full ElevenLabs dialogue file + timestamps, per-scene review, renderer VFX.
- Moved `selection.json` to a scene-keyed v2 file with a v1 read fallback; the viewer saves notes per scene.
- Added `/__model` so the viewer previews `.model.json` as a canvas instead of raw JSON.
- Added `moylabs edit <project> --scene N` (one-based); the viewer reads `?scene=N`.
- Updated the `moylabs` skill, review-notes reference, and guide to the scene-by-scene loop.
- Tests: typecheck clean; **139 unit**, **72 integration** passed.

## Session: 2026-12-04

### Current Status
- **Phase:** post-M11 polish: review-viewer parity and site clarity
- **Shipped:** pencil/range marks, live `working` status, FAQ, fresh viewer screenshot
- **Blocked:** npm publish only (`E401 Unauthorized`); the GitHub Release tarball is the distribution path

### Actions Taken
- Extended `selection.json` marks with `pencil` (`points`) and `range` (`endTime`); viewer draws strokes in an SVG layer and ranges on a track.
- Added toolbar and `1`–`4` shortcuts; point, box, pencil, and range all save notes through the same API.
- Added `moylabs working [project] [text] [--done]`, `.moylabs/working.json`, `GET /api/working`, and a viewer header status.
- Reworked the viewer palette to the silver/graphite/signal direction and regenerated `site/assets/viewer.png` with all four mark types.
- Updated the landing page: review/working copy, FAQ (including whether the model changes output), m10 marked done, no stale “next” row.
- Updated README, guide, and site tests for the new commands and notes.
- Added the `moylabs-pixel` finishing skill: definition, pixel/motion/type/compositing/encode checklist, symptom table, audit commands, and an explicit boundary against `moylabs-styles`.
- Wired `moylabs-pixel` into `setup`/`uninstall`, the release bundle, tests, README, guide, site copy, and the `moylabs` companion list.
- Fixed the invalid YAML frontmatter in `~/.config/opencode/skills/code-reviewer/SKILL.md`; `skills ls` now loads it without the parse warning.

### Test Results
| Test | Expected | Actual | Status |
|------|----------|--------|--------|
| Typecheck | No errors | No errors | pass |
| Unit tests | All pass | 134 passed | pass |
| Integration tests | All pass | 67 passed | pass |
| Build | Packages, studio, release bundle | completed | pass |
| Site screenshots | Desktop, FAQ, mobile | no overflow; FAQ readable | pass |

## Session: 2026-12-03

### Current Status
- **Phase:** M4 model SDK complete; M5 visual studio next
- **Started:** 2026-12-03

### Actions Taken
- Fetched and analyzed reference material (README, project format, CLI, viewer, roadmap).
- Identified the architecture: scene page contract, headless Chrome + WebCodecs, ffmpeg mux, viewer with `selection.json`, three skills.
- Ran brainstorming: confirmed full parity + differentiated visual studio; picked model-first authoring over code-first AST and IR+codegen.
- Decided to use npm workspaces after confirming pnpm is absent.
- Created `moylabs/` project folder and initialized git.
- Initialized planning-with-files (`task_plan.md`, `findings.md`, `progress.md`).
- Wrote the design spec, master roadmap, and the M0–M1 detailed TDD plan.

### Files created/modified
- `docs/superpowers/specs/2026-12-03-moylabs-design.md`
- `docs/superpowers/plans/2026-12-03-moylabs-00-roadmap.md`
- `docs/superpowers/plans/2026-12-03-moylabs-01-foundation-engine.md`
- `task_plan.md`, `findings.md`, `progress.md`

### Test Results
| Test | Expected | Actual | Status |
|------|----------|--------|--------|
| Planning file format | Valid 7 phases | Valid (7 phases) | pass |
| Typecheck | No errors | No errors | pass |
| Unit tests | All pass | 57 passed | pass |
| Integration tests | All pass | 30 passed | pass |
| Example render | 320x180, 30 frames, audio | matched | pass |

## Final Review (M0–M1)

Reviewer: fresh subagent over `d642659..HEAD` (spec + plan + Review Focus + ledger rulings).

### Fixed (Critical/Important)

- **Critical** — `render`/`video` dropped the frame number when `renderAt` threw. `packages/engine/test/encode-error.int.test.ts` RED→GREEN; the encoder now returns `{ frame, detail }` and throws `FrameRenderError`.
- **Important** — `doctor` and `launchChrome` disagreed about Chrome. `launchChrome` now goes through `findChromePath()` (CHROME → Playwright bundled → system), `doctor` uses the same, and `--chrome` is forwarded. `chrome-path.test.ts` added; integration suite green.
- **Important** — server leaked when browser launch failed. Server startup now sits inside `try/finally` in `render`/`video`/`stills`/`events`.
- **Important** — mismatched scene geometry silently corrupted concat. `render` now fails fast; `packages/cli/test/render-mismatch.int.test.ts` RED→GREEN.
- **Important** — missing-ffmpeg path was untested. `probe` missing-binary test added (behavior already correct).
- **Important** — H.264 level ignored fps. `avcCodec(width, height, fps)` picks 3.1/4.0/4.2/5.1/5.2; `avc-level.test.ts` RED→GREEN.
- **Critical (found by CLI smoke)** — the shipped `tsx` entrypoint injected esbuild's `__name` helper inside `page.evaluate`, so `render` failed outside Vitest. The encoder now lives in an injected page script (`ENCODER_SCRIPT`) and is invoked by a string expression; `packages/cli/test/cli-render.int.test.ts` RED→GREEN. The real CLI now writes a valid MP4 (H.264 320x180, 30 frames, AAC).

### Rulings

- Review #5 (encode memory) re-graded **Minor**, deferred to M2 streaming. M1 retains only encoded H.264 chunks (no decoded frames), so memory scales with output size, not resolution × frames. Cost if wrong: long 1080p renders hold encoded chunks in RAM.
- Review #2/#3 fixes are verified by the integration suite (consistent Chrome, no hanging handles) and code inspection; there is no direct failing test because the behavior depends on the machine's browsers and on observable socket cleanup.

### Deferred minors

- `project.json` accepts `codec`/`qp`/`width`/`height` but `render` ignores them.
- `openScene` maps every navigation/ready failure to `SceneLoadTimeoutError`.
- `server` can throw on malformed percent-encoding.
- `video`/`stills`/`events` interpolate raw basenames (URL-special characters break).
- `--root` is parsed but unused.
- README references `examples/scene.html` and `?t=` that the engine never sends.
- Concat temp dir and `.moylabs/parts` are not cleaned.
- Determinism test compares same-page re-renders, not encoded bytes across processes.

### Errors
| Error | Resolution |
|-------|------------|
| `pnpm` not recognized | Switched to npm workspaces. |
| PowerShell rewrite turned UTF-8 arrows/dashes into mojibake in spec/roadmap | Reversed via Windows-1252 → UTF-8 round-trip; verified with read tool. Future edits use the edit/write tools, not `Set-Content`. |

## Phase 4: Foundation & Render MVP (M0–M1) — pending

Not started. Awaiting plan review + execution-method choice.

## 5-Question Reboot Check

| Question | Answer |
|----------|--------|
| Where am I? | Phase 4 complete (M0–M1) |
| Where am I going? | M2–M5, M6–M9, M10–M11 |
| What's the goal? | Full feature parity + model-first visual studio in `moylabs` |
| What have I learned? | See `findings.md`; H.264 needs level 4.0 at 1080p, and WebCodecs requires a secure localhost context |
| What have I done? | M0–M4, 87 tests green, 3-OS CI |

## Execution Ledger (Plan 02b — M2b)

- Task 1: complete — `only` is normalized to unique positive scene numbers (`config.test.ts` 6 passed).
- Task 2: complete — content-addressed cache with atomic part/manifest writes and usability checks (`cache.test.ts` 7 passed).
- Task 3: complete — render plans cached vs missing scenes, stores rendered parts, and returns `{ out, rendered, reused }` (`render-cache.int.test.ts` 2 passed).
- Task 4: complete — `--only 2,3` is forwarded as `[2, 3]` (`render-args.test.ts` 2 passed).
- Suite: `npm run typecheck` clean; `npm test` → 48 passed; `npm run test:int` → 23 passed.
- Ruling: `--only` on a cold cache renders missing scenes too, so the output is always complete. Cost if wrong: a cold `--only` render does more work than a literal reading of "only" suggests.

## Execution Ledger (Plan 03 — M3)

- Task 1: complete — selection model with zod defaults and atomic write (`selection.test.ts` 3 passed).
- Task 2: complete — viewer server: public assets, project files, selection API, SSE, render callback, traversal guard (`server.int.test.ts` 4 passed).
- Task 3: complete — viewer UI: scene list, iframe preview, play/step/scrub, audio sync, click/drag marks, notes panel, live reload, export (`viewer-ui.int.test.ts` passed).
- Task 4: complete — CLI `start`/`edit` with `--port` (`viewer-args.test.ts` passed).
- Suite: `npm run typecheck` clean; `npm test` → 52 passed; `npm run test:int` → 28 passed.
- Deferred: viewer history/versions, dark mode, phone layout, domain + password (later M3 follow-up); the current viewer is local-only.

## Execution Ledger (Plan 04 — M4)

- Task 1: complete — scene model + zod validation, easing, and keyframe clamping (`easing.test.ts` 4 passed, `page.test.ts` 1 passed).
- Task 2: complete — browser runtime (transforms, groups, images, keyframes) and page builder.
- Task 3: complete — `render` writes `.moylabs/generated/scene-<n>.html` for `.model.json` scenes; integration renders a model to MP4 and checks a pixel (`render-model.int.test.ts` 2 passed).
- Task 4: complete — docs, README model section, example model.
- Suite: `npm run typecheck` clean; `npm test` → 57 passed; `npm run test:int` → 30 passed.
- Fix: the viewer e2e copied `selection.json` from the example into its temp project (the screenshot left one behind); its copy filter now excludes `selection*`, and the screenshot script uses a temp project.
- Ruling: model scenes are rendered by generating a page and using the existing engine, not by teaching the engine a second renderer. Cost if wrong: a generated file per model scene under `.moylabs/generated`.

## Plan 05 (M5) — written

- Wrote `docs/superpowers/plans/2026-12-03-moylabs-05-studio.md`: 10 tasks covering the built React/Vite/Zustand shell served at `/studio`, project/model API + `studio` CLI, undoable store and model ops, geometry/hit testing, inspector/save/undo, canvas handles, timeline + keyframes, freeform read-only + reload safety, and SSIM parity + docs.
- Consulted Context7 for React 19 (`useSyncExternalStore`, `flushSync`, pointer capture), Zustand (`createStore` + `useStore`), and Vite (`base`, `build.outDir`, multi-page inputs, dev proxy).
- Key decisions: studio builds to `packages/app/studio-dist/` (gitignored) and is served at `/studio`; browser code imports `@moylabs/sdk/browser` so `page.ts`/`node:fs` never enters the bundle; `markSaved` clears only the dirty flag; all model writes validate with `parseSceneModel` then atomic replace.
- Not started: awaiting plan review + execution method.

## Execution Ledger (Plan 07 — M7a)

- Working directly on `main` (user direction).
- Plan: `docs/superpowers/plans/2026-12-03-moylabs-07-media-core.md`. M7 is sliced: **M7a** sprites + comp grain/light (this plan), **M7b** camera, **M7c** footage via mediabunny.
- Task 1: complete (`feat(sdk): add sprite and comp schema`; `media.test.ts` → 2 passed, `model-ops.test.ts` → 8 passed; `npm test` → 93 passed; typecheck clean). Added `spriteFrame`, the `sprite` layer type/fields, `SceneModel.comp` (`grain`, `light`), and the sprite layer default.
- Task 2: complete (`feat(sdk): render sprites and comp effects`; `render-media.int.test.ts` → 2 passed; studio load/parity/inspector → 4 passed; typecheck clean). Runtime preloads/draws sprite sub-rects, then draws a seeded grain (deterministic per `t`) and a radial light.
- Task 2: Ruling: generated model pages and the studio preview carry `<base href="/">`, so project-relative asset `src` resolves against the served project root. This also fixes a latent M4 image-layer bug (images under `.moylabs/generated/` previously resolved one directory too deep). Cost if wrong: a page served from a non-project-root base would misresolve relative assets.
- Task 3: complete (`feat(studio): add sprite layers`; `model-ops.test.ts` → 8 passed, `studio-inspector.int.test.ts` → 2 passed; `npm test` → 93 passed; typecheck clean). Added the Add Sprite button and sprite inspector fields.
- Task 3: Ruling: the sidebar now gives the layer tree its own scroll (`max-height: 45%`) and the inspector its own scroll, because the taller sprite inspector covered the layer controls. Cost if wrong: on very short viewports the layer list scrolls sooner.
- Task 4: complete (`docs: document sprites and comp effects`; `npm run typecheck` clean; `npm test` → 93 passed; `npm run test:int` → 46 passed across 30 files). README/skill/changelog document sprite + comp; ROADMAP marks M7 in progress (M7a shipped).

## Execution Ledger (Plan 07b — M7b: camera)

- Plan: `docs/superpowers/plans/2026-12-03-moylabs-07b-camera.md`.
- Task 1: complete (`feat(sdk): add camera math and schema`; `camera.test.ts` → 5 passed; `npm test` → 99 passed; typecheck clean). Added `cameraAt`/`projectPoint`/`unprojectPoint`/`screenDeltaToModel`, `SceneModel.camera` (x, y, zoom, rotation, keyframes).
- Task 2: complete (`feat(sdk): render through a camera`; `render-camera.int.test.ts` → 2 passed; `camera.test.ts` → 5 passed; typecheck clean). Runtime wraps the layer loop in the camera transform; background stays in screen space and comp effects draw after.
- Task 2: Ruling: the camera target defaults to the canvas center, so `cameraAt(camera, t, canvas)` returns the identity view `{ center, zoom 1, rotation 0 }` and an uncamera'd model is pixel-identical to before. Supersedes Task 1's initial `cameraAt(camera, t)` signature. Cost if wrong: none for existing models; camera keyframes still override the default.
- Task 3: complete (`feat(studio): edit camera and drag on the projected canvas`; `model-ops.test.ts` → 9 passed, `studio-camera.int.test.ts` → 1 passed, inspector/canvas → 3 passed; `npm test` → 100 passed; typecheck clean). Camera inspector fields, `updateCamera` store action, and a camera-aware overlay (projected bbox, unprojected pointer, zoom/rotation-scaled drag deltas).
- Task 3: Ruling: camera keyframe *editing UI* (a camera timeline row) is deferred; the schema/runtime support camera keyframes and `cameraAt` unit tests cover them, while the studio edits the static camera. Cost if wrong: keyframed camera moves are authored in JSON for now.
- Task 4: complete (`docs: document the camera`; `npm run typecheck` clean; `npm test` → 100 passed; `npm run test:int` → 52 passed across 32 files). README/skill/changelog document the camera; ROADMAP keeps M7 in progress (footage remains).

## Execution Ledger (Plan 07c — M7c: footage)

- Plan: `docs/superpowers/plans/2026-12-03-moylabs-07c-footage.md`.
- Research: Context7 mediabunny docs → `Input` + `ALL_FORMATS` + `UrlSource`/`BlobSource` + `CanvasSink.getCanvas(t)`. The package ships a self-contained ESM bundle at `dist/bundles/mediabunny.mjs`.
- Task 1: complete (`feat(sdk): add video layers and serve mediabunny`; `media.test.ts`/`model-ops.test.ts` → 13 passed; typecheck clean). Added `videoTime`, the `video` layer type/default, and `GET /moylabs-media.mjs` on the engine and app servers (Vite dev proxies it).
- Task 1: Ruling: the runtime will fetch a clip fully and decode via `BlobSource` instead of `UrlSource`, because the dev/static server has no HTTP Range support and mediabunny's `UrlSource` expects 206 responses. Cost if wrong: whole clips are held in memory (fine for short footage; add Range support later for large files).
- Task 2: complete (`feat(sdk): decode footage with mediabunny`; `render-video.int.test.ts` → 2 passed; `render-model/media/camera` → 13 passed; `npm test` → 103 passed; typecheck clean). The runtime lazily imports `/moylabs-media.mjs`, decodes via `Input` + `BlobSource` + `CanvasSink.getCanvas(start + t)`, and `render`/`renderAt` are async (engine awaits; studio preview awaits with a stale-result guard). Missing/undecodable footage draws nothing and `ready` still resolves.
- Task 3: complete (`feat(studio): add video layers`; `studio-inspector.int.test.ts` → 2 passed, `studio-video.int.test.ts` → 1 passed; `npm test` → 103 passed; typecheck clean). Add Video button, video clip/start inspector fields, and a studio e2e that previews a generated clip at two playhead times (validates the app-server media route and async preview).
- Task 4: complete (`docs: document footage`; typecheck clean; `npm test` → 103 passed; `npm run test:int` → 57 passed). README/skill/changelog document footage; ROADMAP marks M7 shipped; next is M8.

## Execution Ledger (Plan 08 — M8a: beats)

- Plan: `docs/superpowers/plans/2026-12-03-moylabs-08-media-advanced.md`.
- Task 1: complete — `encodeWav`/`parseWav` PCM codec (`wav.test.ts` → 2 passed).
- Task 2: complete — `detectBeats`/`bpmFromBeats` (`beats.test.ts` → 2 passed).
- Task 3: complete — `moylabs beats` (`beats.test.ts` → 1 passed, `beats.int.test.ts` → 1 passed; ffmpeg conversion covered).
- Task 4: complete (`docs: document beats`). `npm run typecheck` clean; `npm test` → 110 passed; `npm run test:int` → 59 passed. README/skill/changelog document beats; ROADMAP marks M8 in progress.

## Execution Ledger (Plan 08b — M8b: captions + cut)

- Plan: `docs/superpowers/plans/2026-12-03-moylabs-08b-captions.md`.
- Task 1: complete — SRT parse/format (`srt.test.ts` → 2 passed).
- Task 2: complete — caption model (`captions.test.ts` → 1 passed).
- Task 3: complete — cut/retime (`cut.test.ts` → 2 passed).
- Task 4: complete — `moylabs captions`/`moylabs cut` (`captions-cut.test.ts` → 1 passed, `captions-render.int.test.ts` → 1 passed). `npm run typecheck` clean; `npm test` → 118 passed; `npm run test:int` → 60 passed. README/skill/changelog updated.

### Final Review (Plan 08b — M8b)

- **Critical — odd/non-finite canvas dimensions were accepted.** `captionsModel` now requires positive even integers for `width`/`height` and positive `fontSize`/margin; the CLI surfaces the error and exits 1. Tests cover `--width 321` and `--width abc`.
- **Important — multi-line cues rendered as one line.** Cue text is split into stacked text layers (line-height spacing); a test asserts two layers with different `y`.
- **Important — inline SRT tags were drawn literally.** The caption path strips `{\...}` and `<...>` markup; tested.
- **Important — a gap exactly at `maxGap` failed to merge due to float error.** `cutPauses` rounds the gap before comparing; a boundary test covers 0.3/0.3.
- **Important — missing acceptance tests.** Added empty-transcript (captions and cut), odd canvas, retimed-SRT round-trip, and end-before-start rejection.
- Also fixed the ledger heading hierarchy and the plan's `--srt` → `--retimed` naming.
- Suite after the fix pass: typecheck clean; `npm test` → 124 passed; `npm run test:int` → 60 passed.
- Deferred minors: `removed` lists only internal pauses (leading/trailing silence is implicit; `keep` is authoritative); `retimeCues` is O(n²) and a zero-length cue at a segment edge can land in the previous segment.

### Execution Ledger (Plan 10 — M10a: distribution commands)

- Plan: `docs/superpowers/plans/2026-12-03-moylabs-10-distribution.md`.
- Task 1: complete — `setup`/`uninstall` (`setup-uninstall.test.ts` → 2 passed).
- Task 2: complete — `update` (same test file, command wiring).
- Task 3: complete — `bench` (`bench.int.test.ts` → 1 passed).
- Task 4: complete — docs. `npm run typecheck` clean; `npm test` → 126 passed; `npm run test:int` → 61 passed. README/skill/changelog updated; ROADMAP marks M10 in progress.

## Execution Ledger (Plan 10b — packaging)

- Added `tsup` builds for `core`, `sdk` (index + browser), `engine`, `app`, and `cli` (index + bin); packages point at `dist` and list `files` for packing.
- `@moylabs/app` ships `public/` + `studio-dist/`; `@moylabs/cli` ships a build-time copy of `skills/moylabs` (via `scripts/copy-skill.mjs`), and `setup` resolves the skill from source or a built package.
- Development remains source-first: `tsconfig` paths map `@moylabs/*` to source (verified `tsx` resolves source with `dist` removed).
- Verified: `npm run build` succeeds; `node packages/cli/dist/bin.js --version` and packaged `setup`/`uninstall` work; `npm pack --dry-run` includes `dist`/`public`/`studio-dist`/`skills`; `npm run typecheck` clean; `npm test` → 126 passed; `npm run test:int` → 61 passed.
- Remaining: actual `npm publish` (credentials), full benchmark, docs polish.

## Execution Ledger (M8c, M9, M10c, M11)

- **M8c adapters**: `packages/cli/src/commands/tool.ts` (`depth`/`matte`/`track` via a local `--cmd` with `{in}`/`{out}`); `tool-adapters.test.ts` → 2 passed.
- **M9 skills**: `skills/moylabs-assets` and `skills/moylabs-styles` with references/install scripts; `setup` installs all three skills and `uninstall` removes them; `setup-uninstall.test.ts` → 3 passed.
- **M10c**: `bench` accepts `--width/--height/--frames` (`bench.int.test.ts` → 2 passed); `npm run publish:check` validated all five tarballs with `npm pack --dry-run`.
- **M11**: `site/` landing page (`index.html`, `styles.css`, `main.js`) + `scripts/serve-site.mjs` + `npm run site`; `site.test.ts` → 3 passed. Screenshots verified desktop (1280) and mobile (390); reveal is JS-gated so content is visible without JS.
- Suite: `npm run typecheck` clean; `npm test` → 132 passed; `npm run test:int` → 62 passed.

## Session: redesign, tools, docs (2026-12-04)

- Rewrote `README.md`: what it is, quick start, usage, CLI, scene contract, model scenes, studio, skills, local media tools, layout, development, "Do I need npm?", roadmap.
- Added `DESIGN.md` and redesigned `site/` (asymmetric hero + workbench, hairline feature matrix, numbered spec index, tactile buttons, copy buttons, JS-gated reveal). Verified desktop (1280) and mobile (390) screenshots; GitHub Pages deployment is live at https://mocasus.github.io/moylabs/.
- Removed every third-party product reference from README, docs, spec, plans, skills, CLI help, and tests; import fixtures are now "freeform".
- Installed local media tools under `tools/` (git-ignored venv/Blender): OpenCV tracking, rembg/u2netp matte, torch/transformers Depth Anything V2, portable Blender 5.3. Added `tools/{depth,matte,track,blender_render}.py`; smoke-tested depth (320x180 L), matte (RGBA alpha), track (29 frames JSON), and Blender (`--factory-startup`, PNG output).
- `npm publish` remains blocked: `npm whoami` returns 401, so no npm credentials are configured. Packaging and `publish:check` are ready; local install works via `npm pack`.
- Suite: `npm run typecheck` clean; `npm run build` succeeds; `npm test` → 132 passed; `npm run test:int` → 65 passed.

## Execution Ledger (M2c + Pages)

- **ProRes 4444**: `packages/engine/src/capture.ts` captures PNG frames and `encodeProresFrames` writes `prores_ks` 4444 `yuva444p10le`; `render` has a ProRes branch (default `out/video.mov`, cache bypassed). `probe` now returns `pixFmt`. `render-prores.int.test.ts` → 1 passed (prores, 320×180, 30 frames, `yuva444p*`).
- **Layer fades**: `fadeIn`/`fadeOut` on layers (schema + runtime) around `timing.in`/`timing.out`; studio inspector fields; `render-fade.int.test.ts` → 2 passed.
- **GitHub Pages**: relative asset paths, `site/.nojekyll`, `.github/workflows/pages.yml`; `site.test.ts` → 3 passed.
- Suite: `npm run typecheck` clean; `npm test` → 132 passed; `npm run test:int` → 65 passed.

## Final Review (Plan 08 — M8a)

- **Critical — the detector emitted a beat every `minGap` for any sustained/steady/noisy audio.** On the bundled steady tone it reported 5 beats / 500 BPM. Rewrote `detectBeats` as onset flux (per-frame rise over a 50 ms local mean) and fixed the even-count BPM median. `example/audio/click.wav` now yields 1 beat / `bpm: null`. Added a steady-tone regression test (RED→GREEN).
- **Important — conversion and I/O hardening.** The ffmpeg conversion now runs inside `try/finally` so the temp WAV is always removed; a non-PCM WAV is parsed first and converted on failure; the output directory is created; ffmpeg errors surface as `MissingBinaryError`/a decode message; `runCli` catches `beats` errors and returns 1, and `bin.ts` has a top-level catch. Tests cover a nested output path and a missing input.
- The MP3 integration test now allows 118–122 BPM for lossy-encoding jitter (it was 121).
- Suite after the fix pass: typecheck clean; `npm test` → 112 passed; `npm run test:int` → 59 passed.
- Deferred minors: `parseWav` does not bounds-check a short `fmt` chunk before reading; error ordering reports "only PCM" before "missing fmt/data"; the README example now uses a generic `music.mp3` because `example/audio/click.wav` is a steady tone.

## Final Review (Plan 07c — M7c)

Fresh reviewer over `945a0c6..e145d76`. No Critical findings.

### Fixed (Important)

- **Important — the studio preview could show a stale frame under rapid scrubbing.** The "render" guard was checked only before starting; an older async render could resolve last. Added `studio/src/render-queue.ts` (coalesces to the latest target) used by `Preview`; the engine path is unaffected. `render-queue.test.ts` (2 tests) RED→GREEN.
- **Important — the non-zero `start` offset had no end-to-end test, and the tested helper was not the shipped code.** Added `render-video.int.test.ts` "offsets footage by the layer start" (a 3-colour clip, `start: 0.5`) RED→GREEN.
- Also switched the served bundle to `mediabunny.min.mjs` (~760 KB vs 1.6 MB) and gave the engine server the same `.mp4`/`.webm`/`.mov` MIME entries as the app server.
- Suite after the fix pass: `npm run typecheck` clean; `npm test` → 105 passed; `npm run test:int` → 58 passed.

### Rulings on the reviewer's remaining Important item

- **Per-frame `CanvasSink.getCanvas` can re-decode from a keyframe for long clips.** Kept for v1 because it is the documented API and is correct for short motion-graphics clips; a sequential `canvases(start, end)` cursor (and gating decode on `timing.in/out`) is the optimization to do before long-footage work in M8. Cost if wrong: long clips render slower than necessary and may drop frames under rAF playback.

### Deferred minors

- `window.__moylabsMedia` is an unused escape hatch; remove or document.
- Failures are cached per page session (`null` clip / rejected media import) until reload.
- `Input` is never disposed and whole clips live for the page session.
- `start` means a scene-time delay for sprites but a source in-point for video; document or reconcile.
- "+ Video" starts with an empty `src` and renders nothing until the user types a path.
- `mediaBundle()` assumes a sibling min file from the resolved package main; resolve the bundle path explicitly if the exports map changes.
- The M3 viewer does not await async `renderAt` (latent; model scenes are not opened there).
- The served bundle is minified but still full-clip fetch; HTTP Range support would allow `UrlSource` and streaming.

## Final Review (Plan 07b — M7b)

Fresh reviewer over `0547980..ea56520`. No Critical findings.

### Fixed (Important)

- **Important — keyframed camera `zoom` could be ≤ 0, producing NaN.** `Camera keyframes` are now a typed `{x,y,zoom,rotation}` object with a refinement rejecting `zoom ≤ 0` keyframes; `cameraAt`, `projectPoint`, `unprojectPoint`, `screenDeltaToModel`, and the runtime `camAt` clamp a non-positive zoom to a safe value. `camera.test.ts` "rejects non-positive zoom keyframes and clamps defensive input" RED→GREEN.
- **Important — the runtime camera path was untested for rotation and keyframes.** Added `render-camera.int.test.ts` cases "applies camera rotation" (pins the `-rotation` sign) and "moves the frame with keyframed camera values".
- Also typed `Camera.keyframes` keys (`CameraProp`) so typos no longer pass the type checker.
- Suite after the fix pass: `npm run typecheck` clean; `npm test` → 101 passed; `npm run test:int` → 54 passed across 32 files.

### Deferred minors

- Camera inspector shows blank values for an unset camera and maps a cleared field to `0` (effective target is the canvas center); show effective values or treat empty as unset.
- No automated test for camera-aware click-to-select or resize (move is covered).
- The "no camera is identity" render test samples one pixel; a region comparison would be stronger.
- Layer resize still ignores layer rotation (pre-existing), and the runtime duplicates `cameraAt` as `camAt` (a parity test or shared source would prevent drift).
- Camera keyframe editing UI (timeline row) remains deferred per the Task 3 ruling.

## Final Review (Plan 07 — M7a)

Fresh reviewer over `dc9985f..d3178ae` (plan + spec + Review Focus + ledger rulings). No Critical findings.

### Fixed (Important/Minor), each RED→GREEN

- **Important — the runtime's sprite math was untested (and duplicated the exported helper).** Added browser coverage for rows/`columns`, modulo wrap, pre-`start` clamp, missing sheet (no throw), `strength: 0` byte-unchanged, and out-of-radius light. `render-media.int.test.ts` → 5 tests.
- **Important — the studio could author unsavable sprite fields (0/negative/fraction).** Sprite inspector fields now clamp to positive integers (frame rate > 0) and expose `start`; the layer-CRUD e2e fills `frames` with `0` and asserts the store holds `1`.
- **Minor — a sprite authored with only frame dimensions had a 0×0 hit box.** `layerBox` now falls back to `frameWidth`/`frameHeight`; `geometry.test.ts` covers it.
- Suite after the fix pass: `npm run typecheck` clean; `npm test` → 94 passed; `npm run test:int` → 49 passed across 30 files.

### Rulings on the reviewer's remaining Important item

- **`<base href="/">` and `stills`/`video`/`events` on a generated model page.** Re-graded to Minor/deferred: the primary paths (`render`, studio preview) are correct and now covered by the sprite integration test; only pointing those single-page commands at a `.moylabs/generated` model page misresolves relative assets. Cost if wrong: that minority workflow renders without its relative images/sprites until the page is served from the project root.

### Deferred minors

- `dev:studio` proxies `/api`, `/project.json`, `/scenes` only; project-root assets (e.g. `/walk.png`) 404 in the Vite dev server.
- `comp` is previewed but not editable in the studio (edit the JSON).
- Grain opacity is capped at `amount * 0.25`; document or make it linear.
- Grain allocates a fresh `ImageData` each frame (~230k loop at 1080p); reuse the buffer for 4K.
- Spec §7.3 `LayerType` and `SceneModel` shape still lag the implemented model (`sprite`, `comp`, flat transforms).
- Sprite phase uses absolute `t`; a sprite with `timing.in > 0` shows mid-animation unless `start` is set.

## Execution Ledger (Plan 06 — M6)

- Branch: `feat/m6-skill-interop`.
- Plan: `docs/superpowers/plans/2026-12-03-moylabs-06-skill-interop.md` (3 tasks: import command, skill package, docs).
- Context: a freeform `project.json` and the page contract need no translation — `import` validates and optionally copies.
- Task 1: complete (`feat(cli): import freeform projects`; `import.test.ts` → 3 passed, `import-render.int.test.ts` → 1 passed; `npm test` → 82 passed; typecheck clean). `import` collects every missing scene/audio path, validates the copy when a destination is given, and maps incompatibility to exit 1.
- Task 2: complete (`feat(skill): add moylabs agent skill and interop docs`; `skill.test.ts` → 3 passed; `npm test` → 85 passed; typecheck clean). `skills/moylabs/` has SKILL.md frontmatter, four references, `install.mjs` (refuses self-copy), and `selection.mjs` (numbered notes, missing-file hint).
- Task 3: complete (`docs: document the agent skill and freeform interop`; `npm run typecheck` clean; `npm test` → 85 passed; `npm run test:int` → 44 passed across 29 files). README skill + interop sections and CLI table, ROADMAP M6 shipped, CHANGELOG, AGENTS layout/commands, task plan ticked to M7, findings updated.

## Final Review (Plan 06 — M6)

Fresh reviewer over `d558b83..ef8f654` (plan + spec + Review Focus + ledger rulings).

### Fixed (Important), each RED→GREEN

- **Important — a missing or malformed source crashed with a stack trace.** `importCommand` now catches `statSync`/`loadProject` failures and returns an incompatible report with a one-line error, so `runCli` exits 1 cleanly. `import.test.ts` "reports a missing source instead of crashing" and "reports an invalid project.json" RED→GREEN.
- **Important — a destination inside the source mutated the source and crashed.** `import` now rejects any `dest` inside `projectDir` before creating it, and snapshots the source entries with `readdirSync` before copying. `import.test.ts` "rejects a destination inside the source" RED→GREEN.
- **Important — the skill's documented `selection.mjs` path only worked inside the moylabs repo.** `SKILL.md` and `references/review-notes.md` now use `<skill-dir>/scripts/selection.mjs`; `skill.test.ts` asserts the portable form.
- **Important — Review Focus 4/5 had no regression tests.** Added `skill.test.ts` self-install refusal and missing/empty/no-note selection cases, plus import missing-source/invalid/dest-inside tests.
- Suite after the fix pass: `npm run typecheck` clean; `npm test` → 90 passed; `npm run test:int` → 44 passed across 29 files.

### Also fixed (minor)

- Absolute scene/audio paths are accepted (`resolve(projectDir, path)`, matching `core/resolve.ts`).
- `selection.mjs` distinguishes a missing file (ENOENT) from an unreadable/invalid one.
- `install.mjs` self-copy guard is case-insensitive on Windows.
- Removed the stale README "skill lands in M6" line.

### Deferred minors

- A custom-named project file plus `dest` reports `dest/project.json` while copying the original name.
- `SKIP` is duplicated in `new.ts` and `import.ts`; a shared copy helper would remove the drift.
- Import does not deep-validate page HTML (`canvas#c`/`renderAt`/`TOTAL`); the render integration test covers actual rendering.
- Nested `.moylabs`/`out`/`selection` under subdirectories are not skipped, and `.git`/`node_modules`/dotfiles are copied; the plan enumerates only root entries.
- Existing-destination semantics are merge-in-place (unspecified).
- `references/cli.md` omits `prores4444`/`auto` from `--codec` until M2c lands.

## Execution Ledger (Plan 05 — M5)

- Branch: `feat/m5-studio`.
- Pre-flight: shared-interface scan found no conflicts (store ← UI, `@moylabs/sdk/browser` ← preview, model-ops ← inspector/timeline); geometry/keyframe helpers are staged across Tasks 3–4 with matching signatures.
- Ruling: the SDD helper scripts (`sdd-workspace`, `task-start`, `task-done`) need `sh`/WSL, absent on this machine (same as Plan 01); this progress file plus `git log` is the ledger.
- Ruling: Vitest has no Playwright matchers (`toBeVisible`, `toHaveValue`, …). All integration tests use `locator.waitFor()` plus plain `textContent()`/`inputValue()`/`isDisabled()` assertions. Cost if wrong: assertions are slightly more verbose.
- Task 1: complete (`feat(studio): serve a built react shell at /studio`; `studio-host.int.test.ts` → 1 passed; `npm test` → 57 passed; typecheck clean). Vite 8 + React 19.3 + Zustand 5.1; studio builds to gitignored `packages/app/studio-dist/` and is served at `/studio`.
- Task 1: Ruling: `studioDir` must not keep a trailing separator (a trailing `\` broke `safeJoin`'s prefix check and 404'd every asset). Cost if wrong: none.
- Task 2: complete (`feat(app): add project and model api plus studio command`; `studio-api.int.test.ts` → 4 passed; `studio-args.test.ts` → 1 passed; `npm test` → 58 passed; typecheck clean). `--port` is now a value flag, fixing `start`/`edit` positionals too.
- Task 2: Ruling: `modelFile` checks traversal before the `.model.json` extension, so `../package.json` returns 404 and a freeform scene under the project returns 400. Cost if wrong: a traversal attempt is a 404 either way (still rejected).
- Task 3: complete (`feat(studio): add model operations and undoable store`; `model-ops.test.ts` → 5 passed, `studio-store.test.ts` → 5 passed; `npm test` → 68 passed; typecheck clean). Added `setKeyframe`/`removeKeyframe` to `@moylabs/sdk`; the vanilla Zustand store keeps a 100-entry undo/redo stack and commits only real changes.
- Task 4: complete (`feat(sdk): add layer geometry and hit testing`; `geometry.test.ts` → 4 passed; `npm test` → 72 passed; typecheck clean). `layerBox` handles scale, keyframed x/y, text estimation, and group unions; `hitTest` respects timing and rotation; `resizeBox` clamps to >= 1.
- Task 5: complete (`feat(studio): load models and preview through the shared runtime`; `studio-load.int.test.ts` → 1 passed; `npm test` → 72 passed; typecheck clean). App fetches `/api/project` + `/api/model`, creates the store once, exposes `window.__moylabsStudio`, and the preview iframe renders through `MODEL_RUNTIME_SCRIPT`; sampled rect pixel matches `#2C6FE0`.
- Task 5: Ruling: `model-ops` imports helpers from `@moylabs/sdk/browser`, not the root, so Vite does not pull `page.ts` (`node:fs`) into the browser bundle. Cost if wrong: none — the browser entry re-exports the same helpers.
- Task 6: complete (`feat(studio): add inspector, save, and undo redo`; `studio-inspector.int.test.ts` → 1 passed; `npm test` → 72 passed; typecheck clean). Store-controlled inspector fields commit per input event; `markSaved` clears only the dirty flag; Save/Undo/Redo, `Ctrl/Cmd+Z`/`Shift+Z`/`S` wired.
- Task 7: complete (`feat(studio): drag resize and rotate layers on canvas`; `studio-canvas.int.test.ts` → 1 passed; `studio-store.test.ts` → 6 passed; `npm test` → 73 passed; typecheck clean). Pointer capture; live preview via `replaceModel`; one history entry per drag via `commitFrom(original, final)`.
- Task 7: Ruling: canvas resize/size edits write the layer's `width`/`height` from the scaled box, so an exact resize assumes `scale: 1`; a scaled layer resize will normalize scale into width/height on the first resize. Cost if wrong: a scaled layer may jump once when resized, then behave normally.
- Task 8: complete (`feat(studio): add timeline clips and keyframe editing`; `studio-timeline.int.test.ts` → 1 passed; `model-ops.test.ts` → 6 passed; `npm test` → 74 passed; typecheck clean). Clip move/resize and keyframe dot drag use `replaceModel` + one `commitFrom`; add/remove keyframe at the playhead snap to frames via `snapTime`.
- Task 8: Ruling: clip body drag clamps `in`/`out` independently, so a clip that already ends at `duration` shortens when shifted right instead of staying the same length. Cost if wrong: shifting a full-length clip right trims its tail.
- Task 9: complete (`feat(studio): keep freeform scenes read-only and protect dirty edits`; `studio-freeform.int.test.ts` → 2 passed; `npm test` → 74 passed; typecheck clean). Freeform scenes show a read-only notice and disable Save; SSE reloads skip a dirty model and a Reload button discards local edits deliberately.
- Task 10: complete (`feat(studio): ship visual studio v1`; `studio-parity.int.test.ts` → 1 passed, SSIM ≥ 0.98; full suite: `npm run typecheck` clean, `npm test` → 74 passed, `npm run test:int` → 42 passed across 28 files). Docs updated: README studio section + CLI table, ROADMAP M5 shipped, CHANGELOG, AGENTS commands/layout, task plan ticked.
- Task 10: Ruling (bug found by the full suite, not the isolated run): our own `PUT /api/model` broadcasts an SSE reload that was clearing undo history. The SSE handler now skips `replaceModel` when the refetched model JSON equals the in-memory model. Verified by `studio-inspector.int.test.ts` (save → undo → redo) under the full serialized suite. Cost if wrong: an external edit that produces byte-identical JSON is treated as a no-op (correct).
- Deferred minors: keyframe *value* editing is done by moving the playhead and re-adding (no numeric keyframe-value field); inspector has no color picker (text hex field); timeline clip body drag clamps edges independently (Task 8 ruling).

## Final Review (Plan 05 — M5)

Fresh reviewer over `d51da5c..8aeb904` (plan + spec + Review Focus + ledger rulings).

### Fixed (Critical/Important), each RED→GREEN

- **Critical — every canvas/timeline drag wiped the undo history.** Live drags called `replaceModel`, which clears `past`/`future` and `dirty`. Added `previewModel(next)` (model only) for drags and kept `replaceModel` for disk loads. `studio-store.test.ts` "keeps earlier history across a drag preview and commit" RED→GREEN; canvas/timeline suites green.
- **Important — the self-save SSE guard compared `JSON.stringify`, which is key-order sensitive.** A save that added a new layer property (`scale`, `timing`, …) made the refetched (zod-ordered) model differ from the in-memory object, so the own-PUT broadcast cleared undo. Added `sameModel` (canonical, key-sorted) in `model-ops`; `model-ops.test.ts` "treats key order as irrelevant when comparing models" RED→GREEN.
- **Important — `markSaved` was unconditional during an async save.** Edits made during the PUT were marked clean and could be lost. `saveStudio` now marks saved only when the in-memory model is still the snapshot; otherwise it keeps dirty and says so. `save.test.ts` (2 tests) RED→GREEN.
- **Important — layer CRUD was unreachable in the UI.** `LayerTree` now has Add Rect/Text, Delete, and Up/Down wired to the existing store actions. `studio-inspector.int.test.ts` "adds and deletes layers" RED→GREEN.
- **Important — freeform scenes were not rendered in a read-only iframe.** `Readonly` now embeds the real page read-only; `studio-freeform.int.test.ts` asserts the iframe `src` RED→GREEN.
- **Important — redo back to the saved model left the dirty dot on.** Dirty is now derived from a `savedModel` reference. `studio-store.test.ts` "clears dirty when redo returns to the saved model" RED→GREEN.
- **Important — Ctrl/Cmd+Z fired while an input was focused.** The shortcut now bails out on inputs/selects/textareas/contenteditable; the inspector e2e asserts a focused `prop-x` is unchanged by `Ctrl+Z` RED→GREEN.
- Suite after the fix pass: `npm run typecheck` clean; `npm test` → 79 passed; `npm run test:int` → 43 passed across 28 files.

### Deferred minors

- No `onPointerCancel`/`onLostPointerCapture`; a cancelled drag can leave a preview uncommitted. Add a restore path and `touch-action: none`.
- Inspector accepts negative sizes / `out < in`; clamp in the UI or `model-ops`.
- Some studio controls lack labels/`aria-label` and handles are not keyboard-focusable (Global Constraint).
- `remove-keyframe` picks the nearest dot overall, not "at or before" the playhead.
- Test gaps: canvas drag past the edge is not asserted; parity uses a fixed 150 ms sleep and does not self-build `studio-dist`; `setKeyframe`/`removeKeyframe` are only covered through `model-ops`.
- `safeRel` is lexical (no `realpath`); a symlink inside the project could escape. Low risk for a local tool.

### Rulings on the reviewer's declined items

- Unsaved-changes prompt on scene switch/close — not in plan/spec; product decision — cost if wrong: closing the tab can lose a dirty edit (save/reload are explicit).
- `video`/`svg`/`custom` layer types and `SceneModel.fps` — spec §7.3 lists them, but M4 scoped type v1 to rect/ellipse/text/image/group; M5 mirrors M4 — cost if wrong: those layer types stay unsupported until M7.
- Per-keystroke history entries in the inspector — plan explicitly accepts one input event = one history entry — cost if wrong: undo steps are finer than a user may expect.
- CSRF on the local HTTP API — pre-existing M3 surface, local-only, not introduced here — cost if wrong: a malicious local page could POST to `127.0.0.1` (unchanged behavior).

## Execution Ledger (Plan 02 — M2a)

- Task 1: complete — `resolveConfig` with fps/scale/codec/bitrate/parallel (`config.test.ts` 4 passed).
- Task 2: complete — bounded `mapConcurrent` with ordered results and safe error settling (`pool.test.ts` 4 passed).
- Task 3: complete — `videoCodec` for H.264/HEVC, capability gating with `UnsupportedCodecError`, HEVC mux tag (`codec.test.ts`, `encode-hevc.int.test.ts`, `ffmpeg.test.ts`).
- Task 4: complete — per-scene sessions via `mapConcurrent`, order preserved, geometry validated after render (`render-parallel.int.test.ts`).
- Task 5: complete — `--parallel`, `--codec`, `--bitrate` forwarded (`render-args.test.ts`).
- Suite: `npm run typecheck` clean; `npm test` → 38 passed; `npm run test:int` → 20 passed.
- Ruling: Task 4's integration test proves the composed output, while bounded concurrency is proven by the `mapConcurrent` unit test (the integration test would also pass sequentially). Cost if wrong: a regression that serializes rendering would not be caught by the integration test alone.
- CI fix: Ubuntu failed with `moov atom not found` because render parts were written to a shared `example/.moylabs/parts` directory and concurrent test files/processes clobbered them. Each render now uses a unique temp work dir (`moylabs-render-*`) and cleans it up; `render-concurrent.int.test.ts` guards it. Integration tests run with `fileParallelism: false` to avoid Chrome resource contention. Cost if wrong: slightly slower CI, but deterministic.

## Execution Ledger (Plan 01)

- Setup: branch `feat/m0-m1-foundation`; initial docs commit.
- Ruling: the SDD helper scripts need `sh`/WSL, which this machine lacks; this file plus `git log` is the ledger. Cost if wrong: less automated bookkeeping.
- Pre-flight: shared interfaces (`Project` → resolve → engine → CLI) reviewed; no conflicts found.
- Task 1: complete (a1edadf; `npx vitest run packages/cli/test/cli.test.ts` → 3 passed; typecheck clean).
- Task 2: complete (c54713f; `npx vitest run packages/core/test/project.test.ts` → 4 passed; typecheck clean).
- Task 3: complete (`npx vitest run packages/core/test/resolve.test.ts` → 4 passed; typecheck clean).
- Task 4: complete (450f79f; `npx vitest run packages/engine/test/server.test.ts` → 3 passed; typecheck clean).
- Env: Playwright Chrome Headless Shell 159 installed.
- Task 5: complete (135df2d; `npm run test:int -- packages/engine/test/browser.int.test.ts` → 2 passed; typecheck clean).
- Task 5: Ruling: `window.ready` wait needed an in-page `Promise.race` timeout because `page.evaluate` ignores `setDefaultTimeout`. Cost if wrong: a slow scene waits up to timeoutMs (accepted).
- Task 6: complete (`npm run test:int -- packages/engine/test/runtime.int.test.ts` → 2 passed).
- Task 6: Ruling: Task 5's snippet already implemented `renderFrame`, so Task 6 is regression coverage rather than a fresh RED; the behavior is still asserted (pixel color + FrameRenderError with frame + message). Cost if wrong: weaker TDD signal for this one function.
- Env: H.264 WebCodecs (`avc1.42001f`) supported in both bundled Chromium and installed Chrome, but only on a secure context (`127.0.0.1`), not `about:blank`.
- Task 7: complete (`npm run test:int -- packages/engine/test/encode.int.test.ts` → 1 passed; typecheck clean).
- Task 8: complete (`npx vitest run packages/engine/test/ffmpeg.test.ts` → 3 passed; typecheck clean).
- Task 9: complete (`npm run test:int -- packages/cli/test/video.int.test.ts` → 1 passed; page→MP4 verified via ffprobe: 320x180, 15 frames).
- Task 10: complete (`npm run test:int -- packages/cli/test/stills.int.test.ts` → 1 passed; 2 PNGs with valid signature).
- Task 11: complete (`npm run test:int -- packages/cli/test/events.int.test.ts` → 1 passed).
- Task 12: complete (`npm run test:int -- packages/cli/test/render.int.test.ts` → 1 passed; 2 scenes + audio → 30 frames, 320x180, audio present).
- Task 12: Ruling: the plan passed a project folder to `render`, but `loadProject` expected a file. `render` now accepts a folder (appends `project.json`) or a file. Cost if wrong: ambiguous inputs are resolved to `project.json` (accepted).
- Task 13: complete (`npx vitest run packages/cli/test/new-doctor.test.ts` → 2 passed; typecheck clean).
- Task 14: complete (`npm test` → 20 passed; `npm run test:int` → 15 passed).
- Task 14: Ruling: the 1080p test exposed that `avc1.42001f` (L3.1) cannot encode 1080p; the encoder now picks level 3.1/4.0/5.1 from macroblock count. Cost if wrong: exotic resolutions above 4K need a higher level.
- Task 15: complete (CI 3-OS YAML valid; `npm run typecheck`, `npm test` → 20 passed, `npm run test:int` → 15 passed).
- M0–M1 acceptance: `render` writes a playable MP4 with audio; `doctor` reports status; determinism and all six Review Focus failure modes are covered.
