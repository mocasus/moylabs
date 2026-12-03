# moylabs M3: Review Viewer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A local viewer that plays a project's real scene pages, steps frames, saves notes to `selection.json`, reloads a scene on save, and exports.

**Architecture:** `@moylabs/app` serves a small vanilla UI and a JSON API from one HTTP server. The UI embeds the real scene page in a same-origin iframe, drives `renderAt(t)`, overlays marks, syncs project audio, posts notes to the server, and listens for live-reload events. `@moylabs/cli` wires `start`/`edit` with an injected render callback.

**Tech Stack:** Node 24, `node:http`, `node:fs`, `zod`, same-origin iframe + canvas, WebAudio/HTML audio.

## Global Constraints

- The scene page contract is unchanged.
- The viewer is local-first; no network beyond `127.0.0.1`.
- `selection.json` lives in the project folder; snapshots go to `selection/`.
- Static serving must block path traversal.
- Notes are per scene and per frame; saving keeps the latest full selection for that scene.

## Review Focus

1. Saving a note writes `selection.json` and the note survives a viewer reload. (Task 1, Task 2)
2. A scene that throws in `renderAt` shows an error in the viewer, not a frozen tab. (Task 3)
3. Path traversal (`..`) never serves files outside the project. (Task 2)
4. Export failure reports an error and does not crash the server. (Task 2)
5. Audio stays roughly in sync after seeks and pauses. (Task 3)

---

## Task 1: Selection model

**Files:** `packages/app/src/selection.ts`, `packages/app/test/selection.test.ts`

- [ ] Tests: parse a minimal selection; reject a mark with a negative frame; read a missing `selection.json` as `null`; write then read round-trips.
- [ ] Implement `Mark`/`Selection` zod schemas, `parseSelection`, `readSelection`, `writeSelection` (atomic).
- [ ] Commit `feat(app): add selection model`.

## Task 2: Viewer server

**Files:** `packages/app/src/server.ts`, `packages/app/test/server.int.test.ts`

- [ ] Tests: `GET /api/health`; `GET /project.json`; static scene; `POST /api/selection` writes the file and `GET /api/selection` returns it; path traversal is 404; `/api/render` calls the injected callback.
- [ ] Implement `startViewer({ projectDir, port?, render? })`: public assets, project static files, selection API, SSE `/api/events`, render API, traversal guard.
- [ ] Commit `feat(app): add viewer server`.

## Task 3: Viewer UI

**Files:** `packages/app/public/index.html`, `app.js`, `app.css`, `packages/app/src/index.ts`

- [ ] Load `project.json`, list scenes, embed the scene in an iframe, wait for `ready`, read `TOTAL`, call `renderAt(t)`.
- [ ] Play/pause, frame step, scrub, audio sync (one `<audio>` per track).
- [ ] Click/drag marks with notes; draw overlays; save to `/api/selection`; show saved state.
- [ ] Live reload via `EventSource('/api/events')`; export via `POST /api/render`.
- [ ] Commit `feat(app): add viewer ui`.

## Task 4: CLI `start` / `edit`

**Files:** `packages/cli/src/cli.ts`, `packages/cli/test/viewer-args.test.ts`

- [ ] `moylabs start [project] [--port]` starts the viewer with a render callback; `edit` also opens the browser.
- [ ] Test: `--port` is forwarded (mock `startViewer`).
- [ ] Commit `feat(cli): add start and edit`.

## Task 5: Docs, tests, acceptance

**Files:** `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `docs/planning/*`

- [ ] Document the viewer and `selection.json`.
- [ ] Run `npm run typecheck; npm test; npm run test:int` → green.
- [ ] Commit `docs: document the viewer`.
