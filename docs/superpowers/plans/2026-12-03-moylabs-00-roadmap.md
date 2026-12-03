# moylabs Roadmap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reach full motlab feature parity while shipping a model-first visual studio that motlab does not have.

**Architecture:** One renderer. A structured scene model compiles to the frozen `renderAt(t)` page contract; the engine, viewer, and studio all drive that same contract. Packages are split by responsibility (`core`, `sdk`, `engine`, `cli`, `app`) under a npm workspace.

**Tech Stack:** TypeScript strict, Node 24+, npm, zod, commander, Playwright, Vitest, React 19 + Vite + Zustand, WebCodecs, ffmpeg/ffprobe, mediabunny (from M7).

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md`

## Global Constraints

- Node.js >= 24.
- Windows, macOS, and Linux supported from the first milestone.
- Chrome/Chromium required; `ffmpeg` and `ffprobe` on `PATH`.
- Scene page contract is frozen: `<canvas id="c">`, `window.renderAt(t)`, `window.TOTAL`, `window.ready`, optional `window.EVENTS`, `?t=`, `?scale=`, `window.SCENE_START`.
- Canvas width/height are even integers.
- No AI image/video generation. No cloud backend in v1. Local-first.
- TypeScript strict; no `any` in public interfaces.
- Every milestone ends with working, testable software and green CI on 3 OSes.

## Review Focus

These are the failure modes most likely to bite a user and that no single task's happy-path test covers. Each is pinned to a task in the owning plan.

1. A scene with an odd canvas width/height must fail with a clear message, not produce a corrupt MP4.
2. A missing or renamed audio file must fail with the resolved path, not a silent video-only render.
3. A page that throws inside `renderAt(t)` at frame N must report the frame, file, and line.
4. A machine without Chrome or ffmpeg must get install guidance from `moylabs doctor` and `render`, not a stack trace.
5. A 1080p scene of several seconds must stream/chunk encode without unbounded memory growth.
6. A freform scene whose `window.ready` never resolves must time out with the scene name, not hang.

---

## Milestone map

| # | Milestone | Deliverable | Own plan |
|---|---|---|---|
| M0 | Foundation | npm workspace, TS strict, Vitest + Playwright, CI matrix, CLI skeleton | Plan 01 |
| M1 | Render MVP | `project.json` → one or more scenes (sequential, no transitions) → MP4 with audio; `stills`/`video`/`events`/`new`/`doctor` | Plan 01 |
| M2 | Render scale-out | Multi-scene concat, transitions, parallel workers, codecs, `--only`, cache | Plan 02 |
| M3 | Viewer parity | Local server, iframes, timeline+audio, marks → `selection.json`, live reload, history/versions, export, dark mode, phone layout | Plan 03 |
| M4 | Scene model + SDK | `defineScene`, layers, keyframes, compile→contract, freeform import | Plan 04 |
| M5 | Studio v1 | Inspector, timeline editing, canvas handles, keyframes, layer CRUD, undo/redo | Plan 05 |
| M6 | Skill + interop | `moylabs` SKILL.md + references + scripts; motlab project import | Plan 06 |
| M7 | Media core | Footage (mediabunny), camera, comp, sprite | Plan 07 |
| M8 | Media advanced | Depth, beats, cut/captions, matte, tracking, Blender solve | Plan 08 |
| M9 | Asset/style skills | `moylabs-assets` (2D/3D/Blender), `moylabs-styles` | Plan 09 |
| M10 | Distribution | `setup`/`update`/`uninstall`/`doctor`, npm publish, 3-OS CI, docs, example, bench | Plan 10 |
| M11 | Website | `moylabs.dev` marketing site | Plan 11 |

**Parity Complete = M10.**

## Milestone acceptance criteria

### M0 — Foundation
- `npm install` and `npm -r build` succeed on Windows/macOS/Linux.
- `moylabs --version` and `moylabs help` print cleanly.
- CI runs typecheck, lint, and tests on all three OSes.
- Vitest and Playwright harnesses run a trivial passing test each.

### M1 — Render MVP
- `moylabs new demo` creates a runnable sample project.
- `moylabs render demo` writes `demo/out/demo.mp4` with correct fps, dimensions, frame count, H.264, and muxed audio.
- `moylabs stills`, `moylabs video`, and `moylabs events` work on a single page.
- `moylabs doctor` reports Node/Chrome/ffmpeg status.
- Determinism test renders the same frame twice with identical output.
- All five Review Focus failure modes have tests.

### M2 — Render scale-out
- Multi-scene projects render and concatenate in order.
- Transitions render between adjacent scenes.
- `--parallel N`, `--only`, `--qp`, `--bitrate`, and codec selection (`h264`/`hevc`/`prores4444`) work.
- Frame cache reuses unchanged scene parts.

### M3 — Viewer parity
- `moylabs start` serves a local viewer; `edit` opens a project.
- Timeline steps frame-by-frame and zooms; audio plays in sync.
- Click/box/pencil/range marks save to `selection.json` with images.
- Saved scene files reload live; history records and restores versions.
- Export runs from the viewer and writes `out/`.

### M4 — Scene model + SDK
- `defineScene(model)` compiles to the page contract.
- Layers, transforms, timing, and keyframes render identically in engine and viewer.
- Existing motlab freeform `.html` projects render unchanged.

### M5 — Studio v1
- Studio loads a model scene, renders a live preview, and edits the model.
- Inspector edits properties; timeline moves/resizes clips; canvas handles drag/resize/rotate.
- Add/remove/reorder layers; add/edit/delete keyframes; edit text inline.
- Undo/redo; save writes `scene.model.json`; render matches the studio preview via SSIM.

### M6 — Skill + interop
- `moylabs` skill installs into agent folders and builds a scene from a references folder.
- Skill reads `selection.json` and iterates by note number.
- A motlab example project renders unchanged.

### M7–M10
- Each subsystem matches its row in the spec's parity matrix and ships with its own detailed plan and tests.

## Plan dependencies

```
Plan 01 (M0–M1)
  └─ Plan 02 (M2)
       └─ Plan 03 (M3)
            └─ Plan 04 (M4)
                 └─ Plan 05 (M5)
                      └─ Plan 06 (M6)
                           ├─ Plan 07 (M7)
                           │    └─ Plan 08 (M8)
                           ├─ Plan 09 (M9)
                           └─ Plan 10 (M10)
                                └─ Plan 11 (M11)
```

Plans 07–09 may run in parallel after M6 because they touch separate subsystems; 10 depends on 06–09; 11 depends on 10.

## Working agreement

- One plan per milestone, written just-in-time with the writing-plans skill.
- Each task is TDD: failing test → run it → implement → pass → commit.
- Update `task_plan.md`, `findings.md`, and `progress.md` after each phase.
- Do not start M(n+1) until M(n) acceptance criteria pass in CI.


