<div align="center">

# moylabs

**Write a scene. Render a video.**

Local-first video engine. Scenes are code; the browser renders them; you review and polish in a studio.

[![CI](https://github.com/mocasus/moylabs/actions/workflows/ci.yml/badge.svg)](https://github.com/mocasus/moylabs/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/mocasus/moylabs?label=release)](https://github.com/mocasus/moylabs/releases)
[![Site](https://img.shields.io/badge/site-mocasus.github.io%2Fmoylabs-1f5bff)](https://mocasus.github.io/moylabs/)
[![Node.js 24+](https://img.shields.io/badge/node-24%2B-339933)](https://nodejs.org)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue)](LICENSE-MIT)
[![Agent-ready](https://img.shields.io/badge/agent--ready-Claude%20Code%20%C2%B7%20Codex%20%C2%B7%20Cursor%20%C2%B7%20OpenCode-101214)](docs/guide.md)

</div>

moylabs turns a project of scenes into an MP4. A scene is an HTML canvas page with `renderAt(t)`, or a JSON model that compiles to the same page. The engine renders frame by frame in headless Chrome, encodes with **WebCodecs**, and muxes with **ffmpeg**. Agents write scenes; you leave review notes in the viewer and polish layers, keyframes, and camera in the studio. Nothing leaves your machine.

[![A 6-second moylabs render: "Code in. Video out." with a moving dot and progress bar](site/assets/demo-poster.png)](https://mocasus.github.io/moylabs/#demo)

**New here?** [Read the full guide](docs/guide.md).

## Quick start

Requirements: **Node 24+**, **Chrome/Chromium**, and **ffmpeg + ffprobe** on `PATH`.

From a clone:

```bash
git clone https://github.com/mocasus/moylabs
cd moylabs
npm install
npx playwright install chromium

npm run moylabs -- new demo
npm run moylabs -- render demo
```

Or install the packaged build from the [latest release](https://github.com/mocasus/moylabs/releases) (no npm account needed):

```bash
npm install -g ./moylabs-0.1.0.tgz
moylabs doctor
```

Then:

```bash
moylabs new demo
moylabs render demo     # demo/out/video.mp4
moylabs edit demo       # review viewer
moylabs studio demo     # visual studio
```

## Commands

| Command | What it does |
|---|---|
| `render <project> [out]` | Render every scene and its audio into one MP4 |
| `video <page> <out>` | Render one page to an MP4 |
| `stills <page> <dir> <t...>` | Write PNG/JPEG frames |
| `events <page> <out>` | Dump `window.EVENTS` |
| `edit` / `start` | Review viewer: point, box, pencil, and range notes; `--scene N` |
| `studio` | Visual studio |
| `working [project] [text]` | Publish a live status; `--done` clears it |
| `dialogue import <project> --audio <file> --timing <srt|json>` | Import one full dialogue track |
| `dialogue sync <project> [--apply]` | Build the scene timeline and set durations |
| `dialogue check <project>` | Verify audio and scene-duration drift |
| `beats <audio> <out>` | Beat times and BPM |
| `captions <srt> <out>` | Caption scene from an SRT |
| `cut <srt> <out>` | Remove pauses; `--retimed` writes an SRT |
| `depth` / `matte` / `track` | Run a local media tool |
| `import <project> [dest]` | Validate/copy a freeform project |
| `new <folder>` | Create a sample project |
| `setup` / `update` / `uninstall` | Manage the agent skills |
| `bench` | Small render benchmark |
| `doctor` | Check Node, Chrome, ffmpeg, ffprobe |

Flags: `--fps`, `--scale`, `--format`, `--audio`, `--chrome`, `--parallel`, `--codec` (`h264`|`hevc`|`prores4444`), `--bitrate`, `--only`.

## Scenes

A scene is a plain page:

```html
<canvas id="c" width="1920" height="1080"></canvas>
<script>
  window.TOTAL = 3;
  window.ready = Promise.resolve();

  window.renderAt = (t) => {
    const ctx = document.getElementById('c').getContext('2d');
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.fillStyle = '#101214';
    ctx.font = '800 150px sans-serif';
    ctx.fillText('Every scene is code.', 180, 560);
  };
</script>
```

`<canvas id="c">` uses even dimensions. `renderAt(t)` draws the frame at `t` seconds and may be async. `TOTAL` is the length, `ready` resolves when assets load. `EVENTS` is optional. The contract is frozen, so hand-written pages keep working.

A `project.json` lists the scenes and audio:

```json
{
  "fps": 30,
  "scenes": ["scenes/01-title.html", "scenes/02-outro.model.json"],
  "audio": [{ "file": "audio/click.wav", "start": 0, "volume": 0.8 }]
}
```

## Model scenes

A `.model.json` scene is structured JSON the SDK compiles to the page contract, so the studio can edit it and agents can round-trip it.

```json
{
  "version": 1,
  "canvas": { "width": 640, "height": 360 },
  "duration": 2,
  "background": "#f4f1ea",
  "layers": [
    { "id": "title", "type": "text", "x": 64, "y": 210, "text": "Every scene is a model.",
      "font": "700 48px sans-serif", "color": "#101214" },
    { "id": "dot", "type": "ellipse", "x": 520, "y": 120, "width": 80, "height": 80, "fill": "#2c6fe0",
      "keyframes": { "y": [ { "t": 0, "value": 160 }, { "t": 1, "value": 120, "ease": "easeInOut" }, { "t": 2, "value": 160 } ] } }
  ]
}
```

Layer types: `rect`, `ellipse`, `text`, `image`, `sprite`, `video`, `group`. Props include `x`, `y`, `width`, `height`, `scale`, `rotation`, `opacity`, `timing` (`in`/`out`), `fadeIn`/`fadeOut`, and numeric `keyframes`.

- **Footage** (`type: "video"`): `src` and `start`; decoded in-page with mediabunny.
- **Camera**: `x`, `y`, `zoom`, `rotation`, and keyframes.
- **Comp**: deterministic `grain`, a radial `light`, and `effects` (`vignette`, `blur`, `bloom`, `chromatic`, `scanlines`, `glitch`).
- **Sprite**: `src`, `frameWidth`, `frameHeight`, `frames`, `frameRate`, `columns`.

## Studio

`moylabs studio demo` opens a local studio at `/studio`:

- previews the model through the same runtime as the renderer;
- edits properties, text, camera, sprite, and footage in the inspector;
- drags, resizes, and rotates on the canvas with camera-aware handles;
- moves clips and keyframes on the timeline, with layer add/delete/reorder and undo/redo;
- saves `scene.model.json` atomically.

Hand-written pages open read-only. A file reload never overwrites unsaved edits.

## Media tools and skills

Footage, `beats`, `captions`, and `cut` run locally. `depth`, `matte`, and `track` call a command you provide with `{in}`/`{out}` placeholders:

```bash
moylabs depth in.png out/depth.png --cmd "python tools/depth.py {in} {out}"
moylabs matte in.png out/matte.png --cmd "python tools/matte.py {in} {out}"
moylabs track in.mp4 out/track.json --cmd "python tools/track.py {in} {out}"
```

The repo ships a local toolchain under `tools/` (Depth Anything V2, rembg, OpenCV, portable Blender). Install the agent skills with `moylabs setup`: `moylabs` (scene + review loop), `moylabs-assets` (2D/3D/Blender), `moylabs-styles` (palettes, type, motion), `moylabs-pixel` (smoothness, edges, type, compositing, encode), and `moylabs-voice` (one full ElevenLabs dialogue file with timing), and `moylabs-vfx` (deterministic model effects).

## How it works

```
project.json
  scenes[] ──► local server ──► headless Chrome
                                  renderAt(t)  (model scenes compiled by the SDK)
                                  VideoEncoder (WebCodecs) → H.264/HEVC parts
                                  mediabunny → footage frames
  audio[] ──────────────────────► ffmpeg concat + AAC + BT.709
                                    out/<name>.mp4
```

The page encodes its own frames; Node only collects compressed chunks. ffmpeg joins scene parts and muxes audio. ProRes 4444 uses a PNG-frame capture path because WebCodecs does not encode ProRes.

## Develop

```bash
npm run typecheck     # tsc --noEmit
npm test              # unit tests (Vitest)
npm run build         # tsup packages + studio + the release bundle
npm run test:int      # browser + render integration tests
npm run publish:check # npm pack --dry-run for every package
npm run site          # serve site/ at http://127.0.0.1:4174
```

Development resolves workspace packages to TypeScript source through `tsconfig` paths, so `tsx` runs without a build. The release bundle is `packages/moylabs`; `npm pack -w moylabs` produces `moylabs-0.1.0.tgz`.

A packaging error on npm only blocks *publishing*. Installing a release tarball or running from a clone works regardless.

## Documentation

- [Full guide](docs/guide.md) — install, first project, scenes, studio, tools, troubleshooting.
- [Design spec](docs/superpowers/specs/2026-12-03-moylabs-design.md) — behavior and architecture.
- [Design direction](DESIGN.md) — the visual language of the site and apps.
- [Contributing](CONTRIBUTING.md) and [AGENTS](AGENTS.md).

## License

MIT OR Apache-2.0. See [`LICENSE-MIT`](LICENSE-MIT) and [`LICENSE-APACHE`](LICENSE-APACHE).
