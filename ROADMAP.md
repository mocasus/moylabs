# Roadmap

moylabs grows from a render engine into a complete video workflow: scenes as code, a review viewer, a model-first SDK with a visual studio, and agent skills that build the video from your references.

See [`docs/superpowers/specs/2026-12-03-moylabs-design.md`](docs/superpowers/specs/2026-12-03-moylabs-design.md) for the design and [`docs/superpowers/plans/`](docs/superpowers/plans/) for the task-by-task plans.

## Where we are

**M0–M1 shipped**: the render engine, the frozen scene page contract, the CLI (`render`, `video`, `stills`, `events`, `new`, `doctor`), 3-OS CI, and a green test suite.

**M2a shipped**: bounded parallel scene rendering, a validated `RenderConfig`, and H.264/HEVC selection with capability gating.

**M2b shipped**: a content-addressed scene cache and `--only` re-renders.

**M3 shipped**: a local review viewer that plays the real scenes, steps frames, saves notes to `selection.json`, live-reloads, and exports.

**M4 shipped**: model-first scenes (`scene.model.json`) with layers, transforms, timing, keyframes, images, groups, and a compiled `renderAt(t)` page. Not yet published to npm.

**M5 shipped**: a visual studio (`moylabs studio`) with an inspector, canvas drag/resize/rotate, timeline clip and keyframe editing, layer CRUD, undo/redo, atomic save, read-only freeform scenes, and an SSIM parity test.

**M6 shipped**: a `moylabs` agent skill (`SKILL.md`, references, install/selection scripts) and `moylabs import` for validating and copying existing freeform projects.

**M7 shipped**: sprite-sheet layers and comp effects (deterministic grain, radial light), a model camera (target, zoom, rotation, keyframes) with a camera-aware studio overlay, and footage layers decoded in-page with mediabunny.

**M8 in progress**: M8a shipped — beat detection (`moylabs beats`). M8b shipped — SRT captions (`moylabs captions`) and pause removal (`moylabs cut`). The depth/matte/tracking/Blender adapters (M8c) remain.

**M2c in progress**: layer fade transitions and ProRes 4444 (alpha, `.mov`) shipped; cross-scene/glsl transitions remain.

**M9 shipped**: `moylabs-assets` (2D/3D/Blender) and `moylabs-styles` (named looks); `setup` installs all three skills.

**M10 in progress**: `setup`, `update`, `uninstall`, `bench`, `publish:check`, the `tsup` package builds, and a single-package GitHub Release tarball shipped. npm publishing remains optional.


**M11 shipped**: a dependency-free `moylabs.dev` landing site in `site/` (`npm run site`), deployed to GitHub Pages by `.github/workflows/pages.yml`.

## Milestones

| # | Milestone | Scope | Plan |
|---|---|---|---|
| M0 | Foundation | npm workspace, TypeScript strict, Vitest + Playwright, CI | 01 |
| M1 | Render MVP | `project.json`, page contract, headless Chrome, WebCodecs, ffmpeg, CLI | 01 |
| M2a | Render scale-out | Parallel workers, H.264/HEVC selection (done) | 02 |
| M2b | Incremental render | Frame cache + `--only` (done) | 02b |
| M2c | Render polish | Transitions, ProRes 4444 | 02c |
| M3 | Review viewer | Local server, scene preview, playback, frame notes → `selection.json`, live reload, export (done) | 03 |
| M4 | Scene model + SDK | `defineScene`, layers, keyframes, compile to the page contract (done) | 04 |
| M5 | Visual studio | Inspector, timeline editing, canvas drag/resize/rotate, keyframes, undo/redo (done) | 05 |
| M6 | Skill + interop | `moylabs` agent skill, project import (done) | 06 |
| M7 | Media core | Footage, camera, comp, sprites | 07 |
| M8 | Media advanced | Beats, cut/captions, depth/matte/tracking adapters (in progress) | 08 |
| M9 | Asset/style skills | `moylabs-assets` (2D/3D/Blender), `moylabs-styles` (done) | 09 |
| M10 | Distribution | setup/update/uninstall/bench, tsup builds, publish check; npm publish pending | 10 |
| M11 | Website | `moylabs.dev` landing site (done) | 11 |

**Parity target = end of M10.** The visual studio (M4–M5) is intentionally front-loaded because it is moylabs' main differentiator.

## Non-goals for v1

Cloud rendering, realtime multiplayer, AI image/video generation, a mobile app, and a plugin marketplace.
