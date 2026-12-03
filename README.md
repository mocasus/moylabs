# moylabs

Video as code, with a visual studio on top. Scenes are rendered frame by frame in headless Chrome with WebCodecs; a project's scenes and audio are muxed into an MP4 with ffmpeg.

This repository currently implements **M0–M1**: the render engine, the scene page contract, and the CLI (`render`, `video`, `stills`, `events`, `new`, `doctor`). The model-first SDK, viewer, and studio arrive in later milestones.

## Requirements

- Node.js 24+
- Google Chrome or Chromium
- `ffmpeg` and `ffprobe` on `PATH`

## Quick start

```bash
npm install
npx playwright install chromium
npm run moylabs -- new demo
npm run moylabs -- render demo
```

`render` writes `demo/out/video.mp4`. To render a single page:

```bash
npm run moylabs -- video examples/scene.html out.mp4 --fps 30 --scale 1
```

## Scene page contract

A scene is a plain HTML page with:

- `<canvas id="c">` (even width and height)
- `window.renderAt(t)` — draws the frame at `t` seconds (may be async)
- `window.TOTAL` — length in seconds
- `window.ready` — a promise that resolves when assets are loaded
- optional `window.EVENTS` — `[{ name, t }]`
- optional `?t=` and `?scale=` support

`project.json` lists scenes and audio:

```json
{
  "fps": 30,
  "scenes": ["scenes/01-title.html", "scenes/02-outro.html"],
  "audio": [{ "file": "audio/click.wav", "start": 0, "volume": 0.8 }]
}
```

## Layout

```
packages/core     project + scene resolution, errors
packages/engine   static server, Playwright driver, runtime, WebCodecs encode, ffmpeg mux
packages/cli      commands
example/          runnable sample project
test/fixtures/    scene fixtures for integration tests
docs/             design spec and implementation plans
```

## Development

```bash
npm run typecheck
npm test        # unit tests (Vitest)
npm run test:int  # browser + render integration tests
```

TDD is expected: write the failing test, watch it fail, implement, watch it pass, commit.

## Docs

- Design spec: `docs/superpowers/specs/2026-12-03-moylabs-design.md`
- Roadmap: `docs/superpowers/plans/2026-12-03-moylabs-00-roadmap.md`
- M0–M1 plan: `docs/superpowers/plans/2026-12-03-moylabs-01-foundation-engine.md`
