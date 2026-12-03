<div align="center">

# moylabs

**Video as code. Rendered in the browser. Built for agents, polished by you.**

[![CI](https://github.com/mocasus/moylabs/actions/workflows/ci.yml/badge.svg)](https://github.com/mocasus/moylabs/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](#license)
[![Node.js 24+](https://img.shields.io/badge/node-24%2B-339933.svg)](https://nodejs.org)
[![Agent-ready](https://img.shields.io/badge/agent--ready-Claude%20Code%20%C2%B7%20Codex%20%C2%B7%20Cursor%20%C2%B7%20OpenCode%20%C2%B7%20Copilot-2C6FE0)](docs/superpowers/specs/2026-12-03-moylabs-design.md)

</div>

moylabs turns a project of scene pages into an MP4. Every scene is code; the engine renders it frame by frame in headless Chrome with **WebCodecs** and muxes the result with **ffmpeg**. Agents write the scenes, a local viewer collects review notes, and a visual studio lets a human polish the result without leaving the "scene is code" model.

**Works with:** Claude Code · Codex · Cursor · OpenCode · GitHub Copilot · Gemini CLI · Amp · Windsurf · Muse Code · Antigravity · Hermes Agent. Any agent can author scenes and drive the CLI; the packaged skill lives in [`skills/moylabs`](skills/moylabs).

> **Status: M0–M9 shipped, M11 shipped.** Rendering, the review viewer, model scenes, the visual studio, agent skills, motlab import, sprites, comp effects, a camera, footage, beats, captions, media-tool adapters, and a landing site all work. M10 distribution is in progress (setup/build/pack; npm publish pending).

![moylabs review viewer: a scene preview with a boxed note in the sidebar](assets/viewer.png)

## Why

Most video tools give you either a timeline you drive by hand or a code API you cannot see. moylabs is built the other way around: an agent writes scenes from your references, the engine renders the real pages, and a human reviews and edits the result visually. The scene is always code, so nothing is trapped in a proprietary project file.

## Features

**Rendering**
- **Scenes are HTML pages** with `window.renderAt(t)` — preview, stills, and render all draw the same frames.
- **Fast in-page encoding**: frames are encoded with WebCodecs inside Chrome and never leave the page as images.
- **MP4 with audio**: ffmpeg muxes H.264 or HEVC video and AAC audio, with BT.709 color tags.
- **Parallel rendering** with bounded workers, output order still following `project.json`.
- **Incremental renders**: a content-addressed scene cache and `--only` re-renders.
- **1080p ready**: level selection covers 720p, 1080p30, 1080p60, and 4K30.

**Authoring**
- **Model scenes**: structured layers and keyframes compile to the same `renderAt(t)` page.
- **Media layers**: images, sprite sheets, and footage (decoded in-page with mediabunny).
- **Camera and comp**: pan/zoom/rotate camera with keyframes; deterministic grain and radial light.
- **Visual studio**: inspect, edit, drag/resize/rotate, move clips and keyframes, undo/redo, save.

**Review and interop**
- **Beat detection**: `moylabs beats` writes beat times and BPM from an audio file so scenes can sync to music.
- **Review viewer**: play the real pages, step frames, and leave notes on the frame; notes save to `selection.json` with a snapshot.
- **Media tool adapters**: `moylabs depth`/`matte`/`track` run a local command with `{in}`/`{out}` placeholders.
- **Agent skills**: `moylabs setup` installs `moylabs` (build + review notes), `moylabs-assets` (2D/3D/Blender), and `moylabs-styles` (named looks).
- **motlab interop**: `moylabs import` validates an existing motlab project; freeform pages render unchanged.
- **Honest failures**: odd canvas sizes, missing audio, page errors, missing binaries, and timeouts each get a typed error.

## Quick start

Requirements: **Node 24+**, **Chrome/Chromium**, and **ffmpeg + ffprobe** on `PATH`.

```bash
git clone https://github.com/mocasus/moylabs.git
cd moylabs
npm install
npx playwright install chromium

npm run moylabs -- new demo
npm run moylabs -- render demo
```

`render` writes `demo/out/video.mp4`. Render a single page instead:

```bash
npm run moylabs -- video example/scenes/01-title.html out/title.mp4 --fps 30 --scale 1
```

Review a project:

```bash
npm run moylabs -- edit demo
```

Edit a model scene visually:

```bash
npm run moylabs -- studio demo
```

## CLI

| Command | What it does |
|---|---|
| `moylabs render <project> [out.mp4]` | Render every scene and its audio into one MP4 |
| `moylabs video <page.html> <out.mp4>` | Render one page to an MP4 |
| `moylabs stills <page.html> <outDir> <t...>` | Write PNG/JPEG frames at the given times |
| `moylabs events <page.html> <out.json>` | Dump the page's `window.EVENTS` |
| `moylabs beats <audio> <out.json>` | Detect beats and BPM in an audio file |
| `moylabs captions <srt> <out.model.json>` | Build a timed caption scene from an SRT |
| `moylabs cut <srt> <out.json>` | Remove pauses between cues; `--retimed` writes a compacted SRT |
| `moylabs depth <in> <out.png> [--cmd]` | Run a local depth tool (`{in}`/`{out}` placeholders) |
| `moylabs matte <in> <out.png> [--cmd]` | Run a local matte tool |
| `moylabs track <in> <out.json> [--cmd]` | Run a local tracking tool |
| `moylabs start [project] [--port 4173]` | Run the review viewer |
| `moylabs edit [project]` | Open a project in the viewer |
| `moylabs studio [project]` | Edit model scenes in the visual studio |
| `moylabs import <project> [dest]` | Validate/copy a motlab project |
| `moylabs new <folder>` | Create a sample project |
| `moylabs setup [--dir .claude/skills]` | Install the agent skill |
| `moylabs update` | Print the upgrade command |
| `moylabs uninstall [--dir .claude/skills]` | Remove the installed skill |
| `moylabs bench` | Render a small benchmark and report FPS |
| `moylabs doctor` | Check Node, Chrome, ffmpeg, and ffprobe |

Common flags: `--fps`, `--scale`, `--format`, `--audio`, `--chrome`, `--parallel`, `--codec` (`h264`|`hevc`|`prores4444`), `--bitrate`, `--only`. ProRes 4444 captures PNG frames and writes an alpha-capable `.mov` (default `out/video.mov`).

Analyze a track for beat-synced scenes:

```bash
npm run moylabs -- beats music.mp3 out/beats.json
```

`beats.json` is `{ "audio": "music.mp3", "bpm": 128, "beats": [0.47, 0.94, 1.41] }`. Non-WAV inputs are converted with ffmpeg first, and a steady track with no clear onsets reports `"bpm": null`.

Turn a transcript into captions or a pause-removal plan:

```bash
npm run moylabs -- captions talk.srt scenes/captions.model.json
npm run moylabs -- cut talk.srt out/cut.json --retimed out/retimed.srt
```

`captions` writes a model scene with one centered text layer per cue (editable in the studio). `cut` writes `{ keep, removed, duration }` after dropping gaps larger than `--max-gap` (default 0.5s).

## The scene contract

A scene is a plain HTML page with:

- `<canvas id="c">` — even width and height
- `window.renderAt(t)` — draws the frame at `t` seconds (may be async)
- `window.TOTAL` — length in seconds
- `window.ready` — a promise that resolves when assets are loaded
- optional `window.EVENTS` — `[{ "name": "intro", "t": 0.5 }]`
- optional `?t=` and `?scale=`

```html
<canvas id="c" width="1920" height="1080"></canvas>
<script>
  window.TOTAL = 3;
  window.ready = Promise.resolve();

  window.renderAt = (t) => {
    const ctx = document.getElementById('c').getContext('2d');
    ctx.fillStyle = '#F4F2ED';
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.fillStyle = '#1D1D1F';
    ctx.font = '700 150px sans-serif';
    ctx.fillText('Every scene is code.', 180, 560);
  };
</script>
```

## Project format

```json
{
  "fps": 30,
  "scenes": ["scenes/01-title.html", "scenes/02-outro.html"],
  "audio": [{ "file": "audio/click.wav", "start": 0, "volume": 0.8 }]
}
```

A scene entry ending in `.model.json` is a model scene; anything else is a freeform page. Both render through the same engine.

## Model scenes

A model scene is structured JSON that the SDK compiles to the `renderAt(t)` contract. The studio edits it, agents edit it, and both produce identical frames.

```json
{
  "version": 1,
  "canvas": { "width": 640, "height": 360 },
  "duration": 2,
  "background": "#F4F2ED",
  "layers": [
    { "id": "title", "type": "text", "x": 64, "y": 210, "text": "Every scene is a model.", "font": "700 48px sans-serif", "color": "#1D1D1F" },
    { "id": "dot", "type": "ellipse", "x": 520, "y": 120, "width": 80, "height": 80, "fill": "#2C6FE0",
      "keyframes": { "y": [ { "t": 0, "value": 160 }, { "t": 1, "value": 120, "ease": "easeInOut" }, { "t": 2, "value": 160 } ] } }
  ]
}
```

Layers support transforms (`x`, `y`, `scale`, `rotation`, `opacity`), timing (`in`/`out`), fades (`fadeIn`/`fadeOut` seconds), and numeric keyframes. Layer types are `rect`, `ellipse`, `text`, `image`, `sprite`, `video`, and `group`. See [`example/model/hello.model.json`](example/model/hello.model.json).

**Sprite** — play a frame from a sheet:

```json
{ "id": "walk", "type": "sprite", "x": 40, "y": 120, "src": "walk.png",
  "frameWidth": 32, "frameHeight": 32, "frames": 4, "frameRate": 12, "columns": 4 }
```

**Footage** — draw the decoded frame at `start + t` (in-page, via mediabunny):

```json
{ "id": "clip", "type": "video", "x": 0, "y": 0, "width": 1280, "height": 720, "src": "footage/clip.mp4", "start": 0 }
```

**Camera** — look at a point (default: the canvas center) with zoom and rotation; keyframes work like layer props:

```json
"camera": { "x": 320, "y": 180, "zoom": 1.4, "rotation": 0,
  "keyframes": { "zoom": [ { "t": 0, "value": 1 }, { "t": 2, "value": 1.6, "ease": "easeInOut" }, { "t": 4, "value": 1 } ] } }
```

**Comp** — deterministic grain and a radial light:

```json
"comp": { "grain": 0.3, "light": { "x": 320, "y": 180, "radius": 260, "color": "#ffffff", "strength": 0.4 } }
```

## Visual studio

`moylabs studio demo` opens `/studio`, a React app served by the same local server.

- Preview a model through the **same runtime** the renderer uses.
- Edit properties and text in the inspector; edit the camera; edit sprite/footage settings.
- Drag, resize, and rotate on the canvas (camera-aware handles).
- Move clips and keyframes on the timeline.
- Add, delete, and reorder layers; undo/redo; save writes `scene.model.json`.
- Hand-written `.html` scenes open read-only, and an SSE reload never overwrites unsaved edits.

## Agent skill

```bash
npm run moylabs -- setup
# or copy it directly:
node skills/moylabs/scripts/install.mjs .claude/skills
```

`moylabs setup` installs all three skills into `.claude/skills` by default; pass `--dir` for another agent. `moylabs` covers the scene contract, rendering, and review notes; `moylabs-assets` covers 2D/3D/Blender assets; `moylabs-styles` covers palettes, type, motion, and finishing recipes. It ships `references/` (page contract, model, CLI, review notes) and `scripts/selection.mjs`, which prints notes by number:

```bash
node skills/moylabs/scripts/selection.mjs demo
```

## motlab interop

A motlab project is already a moylabs project — same `project.json`, same frozen scene page contract. `moylabs import` validates it and, with a destination, copies it:

```bash
npm run moylabs -- import path/to/motlab-project
npm run moylabs -- import path/to/motlab-project demo
```

## How it works

```
project.json
  └─ scenes[] ──► local static server ──► headless Chrome
                                            └─ renderAt(t)  (model scenes compiled by the SDK)
                                            └─ WebCodecs VideoEncoder → H.264/HEVC parts
                                            └─ mediabunny decodes footage frames in-page
  └─ audio[] ─────────────────────────────► ffmpeg concat + AAC + BT.709 tags
                                              └─ out/<name>.mp4
```

The engine serves the project directory, opens each scene, waits for `window.ready`, and steps frames with the injected runtime. The page encodes its own frames; Node only collects the compressed chunks. ffmpeg joins the scene parts and muxes audio.

## Repository layout

```
packages/
  core/     project schema, scene/audio resolution, errors
  engine/   static server, Playwright driver, page runtime, WebCodecs, ffmpeg, cache
  cli/      command parsing and commands
  app/      review viewer (server + UI) and the visual studio (studio/)
  sdk/      model-first scenes: layers, keyframes, camera, media, page runtime
skills/     agent skill (SKILL.md, references, scripts)
example/    runnable sample project
test/       fixtures for integration tests
docs/       design spec, roadmap, and milestone plans
```

## Development

```bash
npm run typecheck     # tsc --noEmit
npm test              # unit tests (Vitest)
npm run build         # tsup every package + bundle the studio
npm run build:studio  # bundle the studio to packages/app/studio-dist/
npm run test:int      # build the studio, then browser + render integration tests
npm run publish:check # npm pack --dry-run for every package, in publish order
npm run site          # serve site/ (moylabs.dev) at http://127.0.0.1:4174
```

Development resolves the workspace packages to their TypeScript source through `tsconfig` paths, so `tsx` runs without a build. Published packages point at `dist/`, and `npm pack` includes the viewer assets and the agent skill.

Publishing order (version them together): `@moylabs/core` → `@moylabs/sdk` → `@moylabs/engine` → `@moylabs/app` → `@moylabs/cli`.

TDD is the default: write the failing test, watch it fail, implement, watch it pass, commit. See [`AGENTS.md`](AGENTS.md) for repo conventions.

## Roadmap

| Milestone | Scope | Status |
|---|---|---|
| M0–M1 | Foundation + render MVP | done |
| M2a | Parallel workers + H.264/HEVC | done |
| M2b | Frame cache + `--only` | done |
| M2c | Layer fades, ProRes 4444; cross-scene transitions | in progress (fades + ProRes done) |
| M3 | Review viewer: notes, live reload, export | done |
| M4 | Model-first scene SDK | done |
| M5 | Visual studio: inspector, timeline, canvas | done |
| M6 | Agent skill + motlab import | done |
| M7 | Footage, camera, comp, sprites | done |
| M8 | Depth, beats, cut/captions, matte, tracking, Blender solve | in progress (beats, captions, tool adapters) |
| M9 | Asset and style skills | done |
| M10 | Distribution, docs, benchmark | in progress (setup/build/pack; publish pending) |
| M11 | `moylabs.dev` marketing site | done (`site/`) |

Full detail: [`ROADMAP.md`](ROADMAP.md) · [`docs/superpowers/plans/`](docs/superpowers/plans/).

## Website

[`site/`](site/) is the `moylabs.dev` landing page — a dependency-free static site. Preview it with:

```bash
npm run site
```

It deploys to GitHub Pages from [`.github/workflows/pages.yml`](.github/workflows/pages.yml) at <https://mocasus.github.io/moylabs/>. Enable **Pages → Source: GitHub Actions** in the repository settings once.

## Documentation

- [Design spec](docs/superpowers/specs/2026-12-03-moylabs-design.md) — the authority for behavior.
- [Roadmap plan](docs/superpowers/plans/2026-12-03-moylabs-00-roadmap.md) — milestones and acceptance.
- [Milestone plans](docs/superpowers/plans/) — task-by-task TDD.
- [Planning notes](docs/planning/) — task plan, findings, progress.

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`AGENTS.md`](AGENTS.md). Issues and pull requests are welcome.

## License

MIT OR Apache-2.0, at your option. See [`LICENSE-MIT`](LICENSE-MIT) and [`LICENSE-APACHE`](LICENSE-APACHE).
