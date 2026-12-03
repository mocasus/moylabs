<div align="center">

# moylabs

**Video as code. Rendered locally. Built for agents, polished by you.**

[![CI](https://github.com/mocasus/moylabs/actions/workflows/ci.yml/badge.svg)](https://github.com/mocasus/moylabs/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](#license)
[![Node.js 24+](https://img.shields.io/badge/node-24%2B-339933.svg)](https://nodejs.org)
[![Site](https://img.shields.io/badge/site-mocasus.github.io%2Fmoylabs-2C6FE0.svg)](https://mocasus.github.io/moylabs/)

</div>

moylabs turns a project of scene pages into an MP4. Every scene is code; the engine renders it frame by frame in headless Chrome with **WebCodecs** and muxes the result with **ffmpeg**. Agents write the scenes, a local viewer collects review notes, and a visual studio lets a human polish the result without leaving the "scene is code" model.

No cloud, no database, no proprietary project file. A project is a folder: `project.json`, scene pages or `scene.model.json` files, audio, and assets.

> **Status:** M0–M9 and M11 are shipped; M10 distribution is in progress (setup, builds, and pack checks work; actual npm publishing is optional and not done). The landing site is live at <https://mocasus.github.io/moylabs/>.

## Quick start

Requirements: **Node 24+**, **Chrome/Chromium**, and **ffmpeg + ffprobe** on `PATH`.

```bash
git clone https://github.com/mocasus/moylabs
cd moylabs
npm install
npx playwright install chromium

npm run moylabs -- new demo
npm run moylabs -- render demo
```

`render` writes `demo/out/video.mp4`.

## Usage

Create a project, render it, review it, then edit it:

```bash
npm run moylabs -- new demo          # scaffold a sample project
npm run moylabs -- render demo       # out/video.mp4
npm run moylabs -- edit demo         # review viewer + frame notes
npm run moylabs -- studio demo       # visual studio for model scenes
```

Render one page or a few stills without a project:

```bash
npm run moylabs -- video example/scenes/01-title.html out/title.mp4 --scale 1
npm run moylabs -- stills example/scenes/01-title.html out/stills 0 0.5 1
```

Work with audio and transcripts:

```bash
npm run moylabs -- beats music.mp3 out/beats.json
npm run moylabs -- captions talk.srt scenes/captions.model.json
npm run moylabs -- cut talk.srt out/cut.json --retimed out/retimed.srt
```

Import an existing project that already follows the scene contract (hand-written pages render unchanged):

```bash
npm run moylabs -- import path/to/project
npm run moylabs -- import path/to/project demo
```

Install the agent skills:

```bash
npm run moylabs -- setup              # .claude/skills
npm run moylabs -- setup --dir .opencode/skills
```

## CLI

| Command | What it does |
|---|---|
| `moylabs render <project> [out.mp4]` | Render every scene and its audio into one MP4 |
| `moylabs video <page.html> <out.mp4>` | Render one page to an MP4 |
| `moylabs stills <page.html> <outDir> <t...>` | Write PNG/JPEG frames at the given times |
| `moylabs events <page.html> <out.json>` | Dump the page's `window.EVENTS` |
| `moylabs start [project]` | Run the review viewer |
| `moylabs edit [project]` | Open a project in the viewer |
| `moylabs studio [project]` | Edit model scenes in the visual studio |
| `moylabs import <project> [dest]` | Validate/copy a project |
| `moylabs new <folder>` | Create a sample project |
| `moylabs beats <audio> <out.json>` | Detect beat times and BPM |
| `moylabs captions <srt> <out.model.json>` | Build a timed caption scene from an SRT |
| `moylabs cut <srt> <out.json>` | Remove pauses; `--retimed` writes a compacted SRT |
| `moylabs depth <in> <out.png> [--cmd]` | Run a local depth tool |
| `moylabs matte <in> <out.png> [--cmd]` | Run a local matte tool |
| `moylabs track <in> <out.json> [--cmd]` | Run a local tracking tool |
| `moylabs setup [--dir]` / `update` / `uninstall` | Install, upgrade path, remove the skills |
| `moylabs bench` | Render a small benchmark and report FPS |
| `moylabs doctor` | Check Node, Chrome, ffmpeg, and ffprobe |

Common flags: `--fps`, `--scale`, `--format`, `--audio`, `--chrome`, `--parallel`, `--codec` (`h264`|`hevc`|`prores4444`), `--bitrate`, `--only`.

ProRes 4444 captures PNG frames and writes an alpha-capable `.mov` (default `out/video.mov`).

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
    ctx.fillStyle = '#F4F1EA';
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.fillStyle = '#161616';
    ctx.font = '700 150px sans-serif';
    ctx.fillText('Every scene is code.', 180, 560);
  };
</script>
```

The contract is frozen: preview, stills, and render all drive the same page, so hand-written scenes keep working.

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
  "background": "#F4F1EA",
  "layers": [
    { "id": "title", "type": "text", "x": 64, "y": 210, "text": "Every scene is a model.", "font": "700 48px sans-serif", "color": "#161616" },
    { "id": "dot", "type": "ellipse", "x": 520, "y": 120, "width": 80, "height": 80, "fill": "#2C6FE0",
      "keyframes": { "y": [ { "t": 0, "value": 160 }, { "t": 1, "value": 120, "ease": "easeInOut" }, { "t": 2, "value": 160 } ] } }
  ]
}
```

Layer types are `rect`, `ellipse`, `text`, `image`, `sprite`, `video`, and `group`. They support transforms (`x`, `y`, `scale`, `rotation`, `opacity`), timing (`in`/`out`), fades (`fadeIn`/`fadeOut` seconds), and numeric keyframes.

**Sprite** — play a frame from a sheet:

```json
{ "id": "walk", "type": "sprite", "x": 40, "y": 120, "src": "walk.png",
  "frameWidth": 32, "frameHeight": 32, "frames": 4, "frameRate": 12, "columns": 4 }
```

**Footage** — draw the decoded frame at `start + t` (in-page, via mediabunny):

```json
{ "id": "clip", "type": "video", "x": 0, "y": 0, "width": 1280, "height": 720, "src": "footage/clip.mp4", "start": 0 }
```

**Camera** — look at a point (default: the canvas center) with zoom and rotation:

```json
"camera": { "x": 320, "y": 180, "zoom": 1.4, "rotation": 0,
  "keyframes": { "zoom": [ { "t": 0, "value": 1 }, { "t": 2, "value": 1.6, "ease": "easeInOut" }, { "t": 4, "value": 1 } ] } }
```

**Comp** — deterministic grain and a radial light:

```json
"comp": { "grain": 0.3, "light": { "x": 320, "y": 180, "radius": 260, "color": "#ffffff", "strength": 0.4 } }
```

## Visual studio

`moylabs studio demo` opens `/studio`, a local app served by the same server.

- Preview a model through the **same runtime** the renderer uses.
- Edit properties, text, camera, sprite, and footage settings.
- Drag, resize, and rotate on the canvas with camera-aware handles.
- Move clips and keyframes on the timeline; add, delete, and reorder layers.
- Undo/redo; save writes `scene.model.json` atomically.
- Hand-written pages open read-only; a file reload never overwrites unsaved edits.

## Agent skills

```bash
npm run moylabs -- setup
```

This installs three skills into `.claude/skills` (`--dir` for another agent):

- **moylabs** — build scenes from a references folder, render, and iterate on numbered review notes (`selection.json`).
- **moylabs-assets** — 2D/3D/Blender assets: icons, sprite sheets, textures, rendered stills.
- **moylabs-styles** — coherent palettes, type, motion, grain, and camera recipes.

The `moylabs` skill includes `scripts/selection.mjs`, which prints review notes by number:

```bash
node .claude/skills/moylabs/scripts/selection.mjs demo
```

## Local media tools

The `depth`, `matte`, and `track` commands run a command you provide, so you can plug in any local tool. A ready local toolchain lives in `tools/` (Python venv and portable Blender are git-ignored):

```bash
# Windows paths; use tools/.venv/bin/python on macOS/Linux
npm run moylabs -- depth in.png out/depth.png --cmd "tools/.venv/Scripts/python tools/depth.py {in} {out}"
npm run moylabs -- matte in.png out/matte.png --cmd "tools/.venv/Scripts/python tools/matte.py {in} {out}"
npm run moylabs -- track in.mp4 out/track.json --cmd "tools/.venv/Scripts/python tools/track.py {in} {out}"

# Blender (portable) still render
tools/blender/blender-5.3.0-windows-x64/blender.exe -b --factory-startup -P tools/blender_render.py -- out/hero
```

The Python tools use Depth Anything V2 (depth), rembg/u2netp (matte), and OpenCV Lucas–Kanade (tracking). The depth and matte models download on first use. You can also set `MOYLABS_DEPTH_TOOL`, `MOYLABS_MATTE_TOOL`, and `MOYLABS_TRACK_TOOL` instead of passing `--cmd`.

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

The engine serves the project directory, opens each scene, waits for `window.ready`, and steps frames with the injected runtime. The page encodes its own frames; Node only collects the compressed chunks. ffmpeg joins the scene parts and muxes audio. ProRes 4444 uses a PNG-frame capture path because WebCodecs does not encode ProRes.

## Repository layout

```
packages/
  core/     project schema, scene/audio resolution, errors
  engine/   static server, Playwright driver, page runtime, WebCodecs, ffmpeg, cache, captures
  cli/      command parsing and commands
  app/      review viewer (server + UI) and the visual studio (studio/)
  sdk/      model-first scenes: layers, keyframes, camera, media, srt/captions/cut, page runtime
skills/     agent skills (moylabs, moylabs-assets, moylabs-styles)
site/       static landing page for GitHub Pages
tools/      optional local media tools (git-ignored venv and Blender)
scripts/    build/publish/site helpers
docs/       design spec, roadmap, milestone plans, planning ledger
```

## Development

```bash
npm run typecheck     # tsc --noEmit
npm test              # unit tests (Vitest)
npm run build         # tsup every package + bundle the studio
npm run test:int      # build the studio, then browser + render integration tests
npm run publish:check # npm pack --dry-run for every package, in publish order
npm run site          # serve the landing page at http://127.0.0.1:4174
```

Development resolves workspace packages to TypeScript source through `tsconfig` paths, so `tsx` runs without a build. Published packages point at `dist/`.

## Do I need npm?

No, not for personal use. The repo works with `npm run moylabs -- …` and `tsx` directly. If you want a global command, build once and install the tarball locally:

```bash
npm run build
npm pack -w @moylabs/cli
npm install -g ./moylabs-cli-0.1.0.tgz
```

Publishing to npm is only needed if other people should `npm install -g moylabs` (or `npx moylabs`). The packaging, `files`, `exports`, and `publish:check` are ready; publishing itself needs npm credentials and a version bump.

## Roadmap

| Milestone | Scope | Status |
|---|---|---|
| M0–M1 | Foundation + render MVP | done |
| M2a–M2b | Parallel workers, codecs, cache, `--only` | done |
| M2c | Layer fades, ProRes 4444 | done (cross-scene transitions pending) |
| M3 | Review viewer: notes, live reload, export | done |
| M4 | Model-first scene SDK | done |
| M5 | Visual studio: inspector, timeline, canvas | done |
| M6 | Agent skill + project import | done |
| M7 | Footage, camera, comp, sprites | done |
| M8 | Beats, captions, cut, depth/matte/tracking adapters | done (adapters call local tools) |
| M9 | Asset and style skills | done |
| M10 | Distribution: setup, builds, pack checks | in progress (publish pending) |
| M11 | Landing site | done |

## Documentation

- [Design spec](docs/superpowers/specs/2026-12-03-moylabs-design.md) — behavior and architecture.
- [Roadmap](ROADMAP.md) and [milestone plans](docs/superpowers/plans/).
- [Design direction](DESIGN.md) for the site and viewer/studio visuals.
- [Planning notes](docs/planning/).

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`AGENTS.md`](AGENTS.md). Issues and pull requests are welcome.

## License

MIT OR Apache-2.0, at your option. See [`LICENSE-MIT`](LICENSE-MIT) and [`LICENSE-APACHE`](LICENSE-APACHE).
