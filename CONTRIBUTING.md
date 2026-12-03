# Contributing

Thanks for helping with moylabs.

## Before you start

1. Read `AGENTS.md` and the design spec in `docs/superpowers/specs/`.
2. For behavior changes, check the relevant milestone plan in `docs/superpowers/plans/`.
3. Open an issue for anything larger than a small fix.

## Setup

```bash
npm install
npx playwright install chromium
```

You also need `ffmpeg` and `ffprobe` on `PATH`.

## Workflow

- Write a failing test first, then the minimal implementation.
- Run `npm run typecheck`, `npm test`, and `npm run test:int`.
- Keep the scene page contract unchanged unless a design doc approves a change.
- One logical change per pull request; include tests.

## Code style

- TypeScript strict.
- Prefer small, focused modules.
- No comments that restate the code.
- Windows, macOS, and Linux must all pass CI.
