# Changelog

All notable changes to moylabs are recorded here.

## [Unreleased]

### Added

- `RenderConfig` resolution with `fps`, `scale`, `codec`, `bitrate`, and `parallel`.
- Bounded parallel scene rendering (`--parallel`); output order still follows `project.json`.
- HEVC encoding alongside H.264, with `isConfigSupported` gating and `UnsupportedCodecError`.
- HEVC muxing (`hevc` demuxer + `hvc1` tag).
- CLI flags `--parallel`, `--codec`, `--bitrate`.
- A content-addressed scene cache under `<project>/.moylabs/cache` and `--only` re-renders.
- `renderCommand` reports which scenes were rendered vs reused.
- `@moylabs/app` review viewer: scene preview, play/pause, frame step, audio, click/drag marks with notes, `selection.json` + snapshots, live reload, and export.
- CLI `start` and `edit` commands.
- `@moylabs/sdk`: `scene.model.json` with `rect`, `ellipse`, `text`, `image`, and `group` layers, transforms, timing, numeric keyframes with easing, a browser runtime, and a page builder.
- `render` compiles model scenes and renders them like any other page.
- Visual studio (`moylabs studio`): a React + Vite + Zustand SPA served at `/studio` that previews a model through the same `MODEL_RUNTIME_SCRIPT` as the engine.
- Studio inspector edits layer properties and text; canvas handles move, resize, and rotate; the timeline moves clips and adds/edits/deletes keyframes; layer CRUD and undo/redo.
- Studio saves validated JSON atomically through `PUT /api/model`; freeform `.html` scenes open read-only and SSE reloads never overwrite unsaved edits.
- Studio/engine parity is checked with an SSIM integration test (>= 0.98).
- `skills/moylabs`: an agent skill with SKILL.md, four references, an install script (`.claude/skills`, `.codex/skills`, …), and a `selection.mjs` that prints review notes by number.
- `moylabs import <project> [dest]`: validates a freeform project, reports every missing scene/audio file, optionally copies it, and exits non-zero when incompatible. Freeform pages render unchanged.
- Sprite layers (`type: "sprite"`) play a frame from a sheet by time, with `frameWidth`/`frameHeight`/`frames`/`frameRate`/`columns`/`start`.
- Model comp effects: deterministic grain and a radial light overlay (`SceneModel.comp`). Project-relative asset paths now resolve correctly under `.moylabs/generated/` and the studio preview (`<base href="/">`).
- Model camera (`SceneModel.camera`): target, zoom, rotation, and keyframes, rendered by the shared runtime. The studio has camera fields and a camera-aware canvas overlay (projected bbox, zoom/rotation-scaled drags).
- Footage layers (`type: "video"`): decode a local clip in-page with mediabunny and draw the frame at `start + t`. The servers expose the mediabunny ESM bundle at `/moylabs-media.mjs`; clips are read via `BlobSource` (no HTTP Range dependency). `renderAt` is now async (the engine already awaits it; the studio preview awaits and ignores stale frames).
- `moylabs beats <audio> <out.json>`: short-time energy onset detection with BPM, plus a PCM WAV codec in `@moylabs/engine`. Non-WAV inputs are converted with ffmpeg.
- `moylabs captions <srt> <out.model.json>`: SRT parsing and a timed caption model (centered text layers, editable in the studio).
- `moylabs cut <srt> <out.json>`: pause removal (`keep`/`removed`/`duration`) plus a retimed SRT with `--retimed`.
- `moylabs setup` / `uninstall` install and remove the agent skill; `moylabs update` prints the upgrade path.
- `moylabs bench` renders a small model scene and reports frames, milliseconds, and FPS.
- Publishable packages: `tsup` builds each workspace package to `dist/` (ESM + types); package `exports`/`bin` point at `dist/`, `npm pack` includes the viewer assets and the `moylabs` skill. Development still resolves source via `tsconfig` paths (`tsx` needs no build).
- `moylabs depth` / `matte` / `track`: run a local external tool with `{in}`/`{out}` placeholders (or `MOYLABS_DEPTH_TOOL`, `MOYLABS_MATTE_TOOL`, `MOYLABS_TRACK_TOOL`).
- `moylabs-assets` and `moylabs-styles` skills; `moylabs setup` now installs all three skills.
- `moylabs bench` accepts `--width`, `--height`, and `--frames`; `npm run publish:check` validates every package tarball in publish order.
- `site/`: a dependency-free `moylabs.dev` landing page, served by `npm run site` and deployed to GitHub Pages by `.github/workflows/pages.yml`.
- `--codec prores4444`: captures PNG frames from the scene page and encodes with ffmpeg `prores_ks` profile 4444 (`yuva444p10le`, alpha); default output is `out/video.mov`.
- Layer fades: `fadeIn` / `fadeOut` seconds on any layer, applied around `timing.in`/`timing.out`.
- Redesigned the landing page (`DESIGN.md`, `site/`) and rewrote the README with usage, tools, and npm guidance.
- `tools/`: local scripts for Depth Anything V2 depth, rembg matte, OpenCV tracking, and headless Blender; the Python venv and portable Blender are git-ignored.
- Removed third-party product references from the docs; moylabs is described on its own terms.
- Single-package release: `packages/moylabs` bundles the CLI, viewer, studio, and skills into one `moylabs-<version>.tgz`, with a `Release` workflow that attaches it to GitHub Releases. This gives a working install path without npm publishing.
- `docs/guide.md`: a complete guide covering install, first project, scenes, model scenes, review, studio, media tools, skills, import, CLI, and troubleshooting.

## [0.1.0] — 2026-12-03

First working milestone: the render engine and CLI.

### Added

- npm workspace with `@moylabs/core`, `@moylabs/engine`, and `@moylabs/cli`.
- `project.json` schema validation and scene/audio resolution.
- Static project server with path-traversal protection.
- Playwright browser driver with a frozen scene page contract (`renderAt(t)`, `TOTAL`, `ready`, `EVENTS`).
- In-page WebCodecs H.264 encoding with level selection by resolution and frame rate.
- ffmpeg muxing: video-only parts, concat, AAC audio, BT.709 color tags, `ffprobe` inspection.
- CLI: `render`, `video`, `stills`, `events`, `new`, `doctor`.
- Typed failures for odd canvases, missing audio, page errors, missing binaries, and scene timeouts.
- Determinism, failure-mode, and 1080p encode tests.
- GitHub Actions CI on Ubuntu, Windows, and macOS.

### Notes

- The CLI runs through `tsx`; a build step and npm publishing land in M10.
- Model-first SDK, review viewer, and visual studio are planned for M3–M5.
