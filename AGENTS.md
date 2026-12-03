# AGENTS.md

Instructions for agents working in this repository.

## What this is

`moylabs` is a video-as-code engine. A project is a `project.json` plus scene pages that expose `window.renderAt(t)`, `window.TOTAL`, and `window.ready`. The engine renders frames in headless Chrome and encodes them in-page with WebCodecs before ffmpeg muxes the MP4.

## Non-negotiables

- The scene page contract is frozen. Do not change `<canvas id="c">`, `renderAt(t)`, `TOTAL`, `ready`, `EVENTS`, `?t=`, `?scale=`, or `window.SCENE_START` without a new design doc.
- Canvas width and height are even integers (H.264/HEVC).
- No AI image/video generation. No cloud backend. Local-first.
- TypeScript strict; no `any` in exported signatures.
- TDD: write the failing test first, watch it fail, implement, watch it pass, commit. Update `docs/planning/task_plan.md`, `docs/planning/findings.md`, and `docs/planning/progress.md` after each phase.

## Commands

```bash
npm install
npx playwright install chromium
npm run typecheck
npm test
npm run build
npm run build:studio
npm run test:int
npm run publish:check
npm run site
npm run moylabs -- render example
npm run moylabs -- studio example
npm run moylabs -- import example
```

`npm run build` runs `tsup` for every package (output `packages/*/dist/`) and bundles the studio. Development still runs `tsx` against source: `tsconfig` paths map `@moylabs/*` to `packages/*/src`, so no build is needed to run the CLI or tests. Published packages point at `dist/`.

Development runs TypeScript through `tsx`; no build step yet. `tsup` and npm publishing land in M10.

## Layout

- `packages/core` — project schema, scene/audio resolution, errors
- `packages/engine` — static server, Playwright driver, page runtime, WebCodecs encoder, ffmpeg muxer
- `packages/app` — review viewer server/UI and the visual studio (`studio/`, built to `studio-dist/`)
- `packages/cli` — commands and CLI parsing
- `packages/moylabs` — single-package release bundle (`npm run build && npm pack -w moylabs`)
- `skills/moylabs` — scene/review skill; `skills/moylabs-assets` and `skills/moylabs-styles` are companion skills
- `site/` — the static `moylabs.dev` landing page (`npm run site`, deployed to GitHub Pages)
- `tools/` — optional local media tools (Python venv, depth/matte/track scripts, portable Blender); artifacts are git-ignored
- `DESIGN.md` — the visual direction for the site and viewer/studio
- `example/` — runnable sample project
- `test/fixtures/` — scene fixtures for integration tests
- `docs/superpowers/specs/` — design spec (the authority)
- `docs/superpowers/plans/` — milestone plans (follow task by task)
- `docs/planning/` — task plan, findings, and progress ledger

## Workflow

- One plan per milestone. Read the spec and the plan before changing behavior.
- Implement tasks in order; each task ends with passing tests and a commit.
- Do not start milestone N+1 until milestone N's acceptance criteria pass.
