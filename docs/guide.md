# moylabs — full guide

moylabs turns code into video. A project is a folder: `project.json`, scene pages or `scene.model.json` files, audio, and assets. Every scene draws its own frames in a headless Chrome page; moylabs encodes and muxes them into an MP4 with ffmpeg. Nothing is uploaded.

- **Scenes are code.** A scene is an HTML canvas page with `renderAt(t)`, or a JSON model the SDK compiles to that contract.
- **One renderer.** The review viewer, the studio preview, stills, and the final render drive the same page.
- **Local-first.** Node, Chrome/Chromium, and ffmpeg. No account, no cloud, no database.

## Requirements

- Node.js 24+
- Chrome or Chromium (Playwright can install one)
- `ffmpeg` and `ffprobe` on `PATH`

Run `moylabs doctor` to check all four.

## Install

### Run from a clone (no install)

```bash
git clone https://github.com/mocasus/moylabs
cd moylabs
npm install
npx playwright install chromium

npm run moylabs -- new demo
npm run moylabs -- render demo
```

This is the development workflow. Most commands in this guide use `npm run moylabs -- …`; if you install the CLI, drop the `npm run` part.

### Install a packaged build (no npm account needed)

A GitHub Release ships a single `moylabs-<version>.tgz`. Download it, then:

```bash
npm install -g ./moylabs-0.1.0.tgz
moylabs doctor
```

npm is only the installer here. It fetches the public runtime dependencies (Playwright, mediabunny, zod, zustand) but does not need your npm account.

### Build the tarball yourself

```bash
npm run build
npm pack -w moylabs
npm install -g ./moylabs-0.1.0.tgz
```

## Your first project

```bash
moylabs new demo
cd demo
moylabs render .
```

`demo/out/video.mp4` is the result. The folder looks like:

```
demo/
  project.json
  scenes/01-title.html
  scenes/02-outro.html
  audio/click.wav
```

`project.json`:

```json
{
  "fps": 30,
  "scenes": ["scenes/01-title.html", "scenes/02-outro.html"],
  "audio": [{ "file": "audio/click.wav", "start": 0, "volume": 0.8 }]
}
```

A scene entry ending in `.model.json` is a model scene; anything else is a freeform page.

## How a scene works

A scene is a plain HTML page:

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

- `<canvas id="c">` — width and height must be even (video codecs).
- `window.renderAt(t)` — draws the frame at `t` seconds; it may be async.
- `window.TOTAL` — scene length in seconds.
- `window.ready` — resolves when images/fonts are loaded.
- optional `window.EVENTS` — `[{ "name": "intro", "t": 0.5 }]`.
- optional `window.SCENE_START`, `?t=`, `?scale=`.

Preview one page without a project:

```bash
moylabs video scenes/01-title.html out/title.mp4 --scale 1
moylabs stills scenes/01-title.html out/stills 0 0.5 1
```

## Model scenes

A model scene is JSON compiled to the same contract, so the studio can edit it.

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

Layer types: `rect`, `ellipse`, `text`, `image`, `sprite`, `video`, `group`.

Common props: `x`, `y`, `width`, `height`, `scale`, `rotation`, `opacity`, `fill`, `stroke`, `timing` (`in`/`out`), `fadeIn`/`fadeOut` (seconds), and `keyframes`.

**Sprite**: `src`, `frameWidth`, `frameHeight`, `frames`, `frameRate`, `columns`, `start`.

**Footage**: `type: "video"`, `src`, `start` (the source in-point); the page decodes with mediabunny and draws `start + t`.

**Camera** (model-level):

```json
"camera": { "x": 320, "y": 180, "zoom": 1.4, "rotation": 0,
  "keyframes": { "zoom": [ { "t": 0, "value": 1 }, { "t": 2, "value": 1.6, "ease": "easeInOut" } ] } }
```

**Comp** (model-level): deterministic grain, a radial light, and renderer effects (`vignette`, `blur`, `bloom`, `chromatic`, `scanlines`, `glitch`).

```json
"comp": { "grain": 0.3, "light": { "x": 320, "y": 180, "radius": 260, "color": "#ffffff", "strength": 0.4 } }
```

## Review

```bash
moylabs edit demo
```

The viewer plays the real pages. Use the toolbar or keys `1`–`4` for point, box, pencil, and range. Draw on the frame, or drag the thin track under the timeline to mark a time range, then write a note. Notes go to `demo/selection.json` with a snapshot under `demo/selection/`. While the viewer is open, editing a scene file reloads it.

Review one scene at a time:

```bash
moylabs edit demo --scene 2
```

The `--scene` number is one-based and opens that scene directly. Notes are stored per scene, so switching scenes does not overwrite another scene's review. The studio is optional in this loop.

Show what an agent is changing while it works:

```bash
moylabs working demo "redrawing the intro"
moylabs working demo --done
```

The viewer polls `/api/working` and shows the text in its header. The status lives in `demo/.moylabs/working.json`.

Read notes by number from a script or an agent:

```bash
node .claude/skills/moylabs/scripts/selection.mjs demo
```

## Dialogue from ElevenLabs

Create one full dialogue file and an SRT/timing export in ElevenLabs, then import both:

```bash
moylabs dialogue import demo --audio dialogue.mp3 --timing dialogue.srt
moylabs dialogue sync demo --apply
moylabs dialogue check demo
```

`sync --apply` writes `.moylabs/timeline.json`, sets each model scene's `duration`, and puts the voice track at `start: 0` in `project.json.audio`. Music tracks are preserved. A full audio file without timing is rejected; there is no safe way to guess the scene boundaries.

## Studio

```bash
moylabs studio demo
```

The studio opens at `/studio`.

- Preview a model through the same runtime as the renderer.
- Edit properties, text, camera, sprite, and footage settings in the inspector.
- Drag, resize, and rotate on the canvas; handles account for the camera.
- Move clips and keyframes on the timeline; add, delete, and reorder layers.
- Undo/redo; **Save** writes `scene.model.json` atomically.
- Hand-written pages open read-only, and a reload never overwrites unsaved edits.

## Audio and text

```bash
# beat times + BPM
moylabs beats music.mp3 out/beats.json

# SRT -> a timed caption scene
moylabs captions talk.srt scenes/captions.model.json

# remove pauses between cues; also write a retimed SRT
moylabs cut talk.srt out/cut.json --retimed out/retimed.srt
```

`captions` writes an ordinary model scene (centered text layers with `timing`), so you can open it in the studio.

## Footage, depth, matte, tracking

Footage layers decode clips in-page with mediabunny. For analysis, `depth`, `matte`, and `track` run a command you provide with `{in}` and `{out}` placeholders:

```bash
moylabs depth in.png out/depth.png --cmd "python tools/depth.py {in} {out}"
moylabs matte in.png out/matte.png --cmd "python tools/matte.py {in} {out}"
moylabs track in.mp4 out/track.json --cmd "python tools/track.py {in} {out}"
```

Or set `MOYLABS_DEPTH_TOOL`, `MOYLABS_MATTE_TOOL`, and `MOYLABS_TRACK_TOOL`. The repo ships a local toolchain under `tools/` (Python venv and a portable Blender, git-ignored):

```bash
# Windows; use tools/.venv/bin/python elsewhere
npm run moylabs -- depth in.png out/depth.png --cmd "tools/.venv/Scripts/python tools/depth.py {in} {out}"
npm run moylabs -- matte in.png out/matte.png --cmd "tools/.venv/Scripts/python tools/matte.py {in} {out}"
npm run moylabs -- track in.mp4 out/track.json --cmd "tools/.venv/Scripts/python tools/track.py {in} {out}"

tools/blender/blender-5.3.0-windows-x64/blender.exe -b --factory-startup -P tools/blender_render.py -- out/hero
```

The scripts use Depth Anything V2, rembg, OpenCV, and Blender; the depth and matte models download on first use.

## Agent skills

```bash
moylabs setup                 # .claude/skills
moylabs setup --dir .opencode/skills
```

Six skills are installed:

- **moylabs** — build scenes from a references folder, render, read numbered review notes.
- **moylabs-assets** — 2D/3D/Blender assets.
- **moylabs-styles** — palettes, type, motion, grain, and camera recipes.
- **moylabs-pixel** — motion smoothness, edge and type sharpness, compositing, grain, and encode quality.
- **moylabs-voice** — import one full ElevenLabs dialogue file with timing and sync scene durations.
- **moylabs-vfx** — deterministic bloom, vignette, blur, chromatic, scanlines, and glitch.

`moylabs-styles` chooses the look; `moylabs-pixel` checks whether that look survives playback. Use it after the style pass: it fixes stutter, shimmering edges, soft text, muddy contrast, banding, and codec artifacts without changing the story, assets, or palette.

Remove them with `moylabs uninstall` (same `--dir`).

## Import an existing project

```bash
moylabs import path/to/project
moylabs import path/to/project demo
```

A freeform project that follows the scene contract renders unchanged. Import validates every scene and audio file, reports everything missing, and copies only when you give a destination.

## CLI

| Command | What it does |
|---|---|
| `render <project> [out]` | Render every scene and its audio into one MP4 |
| `video <page> <out>` | Render one page to an MP4 |
| `stills <page> <dir> <t...>` | Write PNG/JPEG frames |
| `events <page> <out>` | Dump `window.EVENTS` |
| `start` / `edit` | Review viewer: point, box, pencil, and range notes; `--scene N` |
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
| `setup` / `update` / `uninstall` | Manage the skills |
| `bench` | Small render benchmark |
| `doctor` | Check Node, Chrome, ffmpeg, ffprobe |

Flags: `--fps`, `--scale`, `--format`, `--audio`, `--chrome`, `--parallel`, `--codec` (`h264`|`hevc`|`prores4444`), `--bitrate`, `--only`.

## How rendering works

```
project.json
  scenes[] ──► local static server ──► headless Chrome
                                        renderAt(t) (model scenes compiled by the SDK)
                                        VideoEncoder (WebCodecs) → H.264/HEVC parts
                                        mediabunny → footage frames
  audio[] ─────────────────────────────► ffmpeg concat + AAC + BT.709
                                          out/<name>.mp4
```

The page encodes its own frames; Node only collects the compressed chunks. ProRes 4444 uses a PNG-frame capture path because WebCodecs does not encode ProRes.

## Troubleshooting

- **`moylabs doctor` fails.** Install Chrome/Chromium (`npx playwright install chromium`), put `ffmpeg` and `ffprobe` on `PATH`, and use Node 24+.
- **Odd canvas error.** Width and height must be even integers.
- **Scene never becomes ready.** `window.ready` must resolve; check the page console for asset errors.
- **ProRes output.** Use `--codec prores4444` and a `.mov` output; it keeps alpha.
- **Long footage is slow.** ProRes re-encodes every frame; H.264 is the fast path. Footage decode is per frame.
- **Windows paths.** Quote commands that contain spaces.

## License

MIT OR Apache-2.0, at your option.
