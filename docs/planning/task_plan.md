# Task Plan: moylabs — video-as-code engine + visual studio

## Goal

Build `moylabs`, a local-first video engine achieving full feature parity while adding a model-first visual studio, shipped in milestone-sized plans with TDD.

## Next Step

M8 (beats, captions, cut, media-tool adapters), M9 (asset/style skills), M10a/b (setup, builds, pack), and M11 (site) are shipped. The only remaining M10 item is the actual npm publish, which needs registry credentials.

## Current Phase

Phases 4 and M2a–M9 complete; M10 in progress (publish pending); M11 complete.

## Phases

### Phase 1: Requirements & Discovery

- [x] Capture reference material (project format, CLI, viewer, roadmap)
- [x] Confirm intent: full parity + visual studio differentiator
- [x] Record requirements, constraints, and gaps in findings.md
- **Status:** complete

### Phase 2: Design & Architecture

- [x] Compare authoring approaches (model-first vs code-first AST vs IR+codegen)
- [x] Choose model-first authoring
- [x] Write and approve `docs/superpowers/specs/2026-12-03-moylabs-design.md`
- **Status:** complete

### Phase 3: Detailed Planning

- [x] Write master roadmap with parity matrix and milestone acceptance
- [x] Write task-by-task TDD plan for M0–M1
- [x] Initialize planning files and record decisions
- **Status:** complete

### Phase 4: Foundation & Render MVP (M0–M1)

- [x] Scaffold npm workspace, TypeScript, Vitest, Playwright, CLI skeleton
- [x] Project schema, scene/audio resolution
- [x] Static server, Chrome driver, runtime, WebCodecs encoder, ffmpeg muxer
- [x] CLI `video`, `stills`, `events`, `render`, `new`, `doctor`
- [x] Failure-mode + determinism tests, 3-OS CI
- **Status:** complete

### Phase 5: Model, Viewer, Studio (M2–M5)

- [x] M2a render scale-out: parallel workers, H.264/HEVC, `RenderConfig`
- [x] M2b incremental render: content-addressed cache + `--only`
- [ ] M2c render polish: layer fades + ProRes 4444 shipped; cross-scene/glsl transitions pending
- [x] M3 review viewer: scene preview, playback, marks → `selection.json`, live reload, export
- [x] M4 model-first scene SDK: layers, keyframes, compiled `renderAt(t)` page
- [x] M5 studio v1: inspector, timeline editing, canvas handles, keyframes, undo/redo
- **Status:** pending

### Phase 6: Skill, Media, Assets (M6–M9)

- [x] M6 `moylabs` agent skill + project import
- [x] M7 media core: sprites + comp effects, camera, and footage via mediabunny
- [x] M8 media advanced: beats, cut/captions, and depth/matte/tracking adapters (M8c). The adapters call user-provided local tools; no models are bundled.
- [x] M9 `moylabs-assets` and `moylabs-styles`
- **Status:** complete

### Phase 7: Distribution, Docs, Website (M10–M11)

- [x] M10 distribution: setup/update/uninstall/bench, tsup builds, publish:check, and GitHub Release tarball shipped; npm publish blocked by registry credentials (`E401`)
- [x] M11 `moylabs.dev` marketing site (`site/`, `npm run site`)
- [ ] Verify parity matrix is fully green
- **Status:** tarball released on GitHub; npm publish blocked (`E401 Unauthorized`)

## Key Questions

1. ~~Do we build a differentiated product?~~ → Yes: full parity + visual studio. (answered)
2. ~~What is the authoring source of truth?~~ → Model-first (`scene.model.json` + optional `scene.ts`). (answered)
3. Should the marketing website ship with v1? → Decided: after engine parity (M11).
4. Which execution method for plans? → pending user choice.

## Decisions Made

| Decision | Rationale |
|----------|-----------|
| Full parity + model-first visual studio | User's explicit direction; the studio is the main differentiator. |
| Model-first (JSON model + SDK compile) | Safe round-trip, one renderer, agent + studio share the model, parity preserved. |
| npm workspaces instead of pnpm | pnpm is not installed; npm 11 workspaces avoid extra global setup. |
| Dev runs via `tsx`; no build in M0–M1 | Keeps the first milestone small; `tsup`/publish deferred to M10. |
| Playwright for Chrome control | Robust browser automation and testable from Vitest. |
| Raw Annex-B H.264 + ffmpeg mux for MVP | Lower risk than an in-page MP4 muxer; in-page muxer is an optional later path. |
| Studio local-first, no backend | Cloud was explicitly not chosen; keeps v1 feasible. |
| One detailed plan per milestone | Writing-plans scope check; each plan ships working, testable software. |
| Work directly on `main`; no feature branches | User direction (2026-12-03): keep only `main`. Commit milestone work straight to `main` after the full suite is green. |

## Errors Encountered

| Error | Attempt | Resolution |
|-------|---------|------------|
| `pnpm` not recognized on this machine | 1 | Switched the workspace tool to npm workspaces; no global install needed. |
| PowerShell `Set-Content` mangled UTF-8 arrows/dashes in docs | 1 | Repaired the encoding and switched to the edit/write tools for all doc edits. |

## Notes

- Re-read the goal and Next Step before major decisions.
- Do not start M(n+1) until M(n) acceptance criteria pass.
- Keep `findings.md` current with research; keep `progress.md` current with actions and test results.
