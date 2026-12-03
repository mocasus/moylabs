# Findings & Decisions

## Requirements

- Build `moylabs` as a repo comparable to `staryone/motlab` + `motlab.dev`.
- **Full feature parity** with motlab.
- **Differentiator:** improve/polish capabilities motlab does not have. Chosen direction: a **visual studio on top of code**.
- Repo name: `moylabs`.
- Must follow: requirements analysis → brainstorming → architecture → detailed implementation plan → TDD → planning-with-files → no implementation until planning is complete.
- Local-first; no cloud backend in v1; website after engine parity.

## Research Findings

### Reference product (motlab, v1.0.0)

- **Engine:** every scene is a plain HTML page with `<canvas id="c">`, `window.renderAt(t)`, `window.TOTAL`, `window.ready`. The viewer and renderer inject `src/page/runtime.js` and drive `renderAt`.
- **Render pipeline:** headless Chrome per scene, frames encoded in-page with WebCodecs `VideoEncoder`, 3 scenes in parallel, then ffmpeg joins parts, sets color tags, and muxes audio. No screenshots piped to ffmpeg.
- **Project format:** `project.json` = `{ fps, scenes: string[], audio: [{ file, start, volume }], qp?, codec? }`. Example scene files are `example/scenes/01-judul.html` etc.
- **CLI commands:** `render`, `new`, `start`, `edit`, `stop`/`restart`, `working`, `history`, `stills`, `video`, `events`, `depth`, `matte`, `help`, `version`, `doctor`, `setup`, `update`, `uninstall`.
- **Page contract:** `<canvas id="c">` (even dimensions), `renderAt(t)` (may be async), `TOTAL`, `ready`; optional `EVENTS`, `?t=`, `?scale=`, `window.SCENE_START`.
- **Viewer:** local server `http://127.0.0.1:4173`, iframes of the real pages, WebAudio, timeline zoom/step, marks (click/box/pencil/range) saved to `selection.json` with images, live reload on save, `working` status, history/versions, export 720p–4K/ProRes 4444.
- **Skills:** `motlab` (build scenes from references), `motlab-assets` (2D/3D/Blender kits), `motlab-styles` (looks). Python scripts + Blender optional.
- **Advanced media:** footage via Mediabunny, camera, comp (light/grain), sprites, depth (Depth Anything V2), matte (SAM 2.1), tracking, Blender camera solve, beats, cut pauses/captions.
- **Scale/reference numbers:** 96 commits, 675 stars; `src/editor.html` is 169 KB; `package.json` has one runtime dep (`mediabunny`); tests use `node --test`; CI on Ubuntu/Windows/macOS.
- **motlab roadmap (so we don't chase near-term items):** marks on footage, render on your own machine, viewer on phone via Tailscale/Cloudflare Tunnel.

### Gaps in motlab (the product opportunity)

- Viewer is **review-only**; no timeline authoring, property inspector, drag/resize layers, or visual keyframes.
- Source of truth is freeform code; non-coders cannot edit.
- No AI image/video generation (deliberate philosophy).
- Render is local only; cloud "Studio" is a waitlist.
- Collaboration is local; no cloud comments/approvals/multiplayer.
- No plugin SDK/marketplace.
- Plain JavaScript, monolithic editor HTML.

## Technical Decisions

| Decision | Rationale |
|----------|-----------|
| Model-first authoring: `scene.model.json` + optional `scene.ts` | JSON round-trips safely; code keeps logic; studio never parses TS. |
| SDK compiles model → frozen `renderAt(t)` contract | One renderer for studio preview, viewer, and engine; motlab projects still render. |
| Freeform `.html` scenes supported read-only in studio | Preserves parity and gives an escape hatch for arbitrary canvas logic. |
| npm workspaces + `tsx` (no build in M0–M1) | pnpm is absent; npm 11 workspaces are built-in; ship the first milestone fast. |
| Playwright for Chrome control | Reliable navigation/evaluate/timeout handling and testable from Vitest. |
| Raw Annex-B H.264 → ffmpeg mux (MVP) | Fewer moving parts than an in-page MP4 muxer; matches a proven fallback. |
| Vitest (unit) + Playwright-driven integration tests | Fast feedback for pure logic; real-browser assertions for render correctness. |
| One detailed plan per milestone | Each plan ships working software; plans stay reviewable and current. |
| MIT OR Apache-2.0 | Matches motlab; permissive and dual-friendly. |
| Website `moylabs.dev` in M11 | Engine parity is the priority. |
| Page helpers injected as strings (`RUNTIME_SCRIPT`, `ENCODER_SCRIPT`) | Avoids esbuild/tsx `__name` leaking into `page.evaluate`; keeps browser code identical under Vitest and the shipped CLI. |
| H.264 level selected from macroblocks × fps | L3.1 cannot encode 1080p; L4.0 handles 1080p30, L4.2 1080p60, L5.1 4K30. |

### M5 studio decisions (from Context7 research)

- **App stack:** React 19 + Vite + Zustand, matching the spec. The studio is a SPA built to `packages/app/studio-dist/` and served by the existing viewer server at `/studio`; Vite `base: '/studio/'` keeps asset URLs correct under the subpath.
- **One renderer in the browser:** the preview iframe evaluates `MODEL_RUNTIME_SCRIPT` from `@moylabs/sdk/browser`; `@moylabs/sdk`'s root entry pulls `page.ts` (`node:fs`), so a `/browser` subpath export is required to keep the bundle clean.
- **State:** a vanilla Zustand store (`createStore` + React `useStore` selectors) holds the model, selection, time, and a bounded undo/redo stack. Pure `model-ops` functions make each edit immutable and unit-testable in Node.
- **Persistence:** `PUT /api/model` validates with `parseSceneModel` and writes via temp file + rename; invalid payloads never touch disk.
- **Safety:** freeform `.html` scenes are read-only; SSE reloads do not overwrite a dirty model.

### M6 interop and skill decisions

- motlab's `project.json` and scene page contract are identical to moylabs', so interop needs no format translation. `moylabs import` validates a project, reports every missing scene/audio file, and copies only when a destination is given.
- The agent skill is a static package under `skills/moylabs/` with dependency-free Node ESM scripts: `install.mjs` copies it into an agent skills folder (refusing a self-copy), and `selection.mjs` prints `selection.json` notes numbered from 1.

### M7a media decisions

- Sprite layers pick a frame with `floor(max(0, t - start) * frameRate) % frames`; `columns` controls row wrapping. The runtime has its own copy of this math (it is an injected string), so integration tests exercise the shipped path directly.
- Comp grain is seeded from `t` only, so the same time renders byte-identical frames; light is a radial gradient drawn with `lighter`.
- Generated model pages and the studio preview use `<base href="/">`, so a project-relative `src` resolves against the served project root. This also fixes M4 image layers, which previously resolved under `.moylabs/generated/`.
- Studio clamps sprite numeric fields to positive integers (frames/columns/frame size) and exposes `start`, so the inspector cannot author a model that fails `parseSceneModel` on save.

### M7b camera decisions

- The camera target defaults to the canvas center, so `cameraAt(camera, t, canvas)` is the identity view when no camera is set (`x=cw/2, y=ch/2, zoom=1, rotation=0`). This keeps existing models pixel-identical.
- Projection is `screen = center + zoom * R(-rotation) * (point - target)`; `unprojectPoint` inverts it. The studio overlay projects the bbox and unprojects pointer input, and scales drag deltas by `1/zoom` with the camera rotation.
- Camera keyframes are supported by the schema and runtime (`cameraAt` uses `valueAt`); the studio edits the static camera. A camera row in the timeline is deferred.

### M7c footage decisions

- mediabunny ships a self-contained ESM bundle; both servers expose it at `/moylabs-media.mjs`, and the runtime imports it lazily only when a `video` layer exists (models without footage never load 1.6 MB).
- Clips are fetched fully and decoded through `BlobSource` because the local static server has no HTTP Range support; `UrlSource` requires 206 responses. Memory cost scales with clip size; Range support is a later optimization.
- `renderAt(t)` is now async (the frozen contract allows it). The engine already awaited it; the studio preview awaits and discards stale results. A missing/undecodable clip draws nothing and never rejects `ready`.

### M8a beats decisions

- Beat detection is local and deterministic: a PCM WAV codec (`encodeWav`/`parseWav`) plus short-time energy onsets (10 ms frames, a peak-relative threshold, 120 ms refractory gap) and a median-gap BPM. Non-WAV inputs are converted to mono 22.05 kHz WAV with ffmpeg first.
- The DSP lives in `@moylabs/engine` (pure, unit-tested); the CLI only handles I/O and conversion.

### M8b captions and cut decisions

- SRT parsing lives in `@moylabs/sdk` (`srt.ts`), captions build an ordinary `SceneModel` of centered text layers with `timing.in/out` (so the engine and studio render them unchanged), and `cut.ts` merges cues within `maxGap`, records the removed ranges, and retimes cues into the compacted timeline.
- The CLI refuses an empty transcript rather than producing a 0-duration model.

### M10a distribution decisions

- `setup` copies the in-repo `skills/moylabs` into `<dir>/moylabs` (default `.claude/skills`) and refuses a destination inside the source; `uninstall` removes only that folder. A published package must include `skills/` next to the CLI for `setup` to resolve it (M10b packaging).
- `update` is a printed upgrade path, not a network call, keeping the tool local-first.
- `bench` generates a small model scene, renders it through the real CLI path, and reports frames/ms/FPS.

### M10b packaging decisions

- Each workspace package builds with `tsup` to `dist/` (ESM + d.ts) and its `main`/`types`/`exports`/`bin` point at `dist`. `npm pack` includes `dist`; `@moylabs/app` also ships `public/` and `studio-dist/`, and `@moylabs/cli` ships the copied `skills/moylabs`.
- Development stays build-free: `tsconfig` `paths` map `@moylabs/*` to source (verified that `tsx` honors them), while tests keep the Vitest aliases. The built CLI resolves its internal deps through the package exports (`dist`).
- `setup` finds the skill from both source (`src/commands` → repo `skills/`) and a built package (`dist/index.js` → `packages/cli/skills/`).
- Publish order is core → sdk → engine → app → cli; actual `npm publish` is not run from the agent.

### M8c/M9/M10c/M11 decisions

- **M8c** ships tool-agnostic adapters (`depth`, `matte`, `track`) that run a user-provided command with `{in}`/`{out}` placeholders (or `MOYLABS_*_TOOL`). No AI models are bundled; the spec's external tools (Depth Anything, SAM, Blender) plug into the same contract. `track` output is JSON; Blender camera solve is another `--cmd` tool.
- **M9** ships `moylabs-assets` (2D/3D/Blender references) and `moylabs-styles` (named palettes/type/motion recipes); `moylabs setup` installs all three skills and `uninstall` removes them.
- **M10c** extends `bench` with `--width/--height/--frames` and adds `npm run publish:check` (`npm pack --dry-run` in publish order); it never uploads.
- **M11** is a dependency-free static landing page in `site/` served by `npm run site`; reveal animations are gated behind a `js` class and content is visible without JavaScript.

### M2c / Pages decisions

- **ProRes 4444** cannot be encoded by WebCodecs in Chrome, so it uses a second path: capture each frame as PNG from the page (`canvas.toDataURL`) and let ffmpeg encode `prores_ks` profile 4444 with `yuva444p10le` (alpha). The default output is `.mov`; ProRes bypasses the H.264 scene cache.
- **Layer transitions v1** are fades: `fadeIn`/`fadeOut` seconds adjust layer opacity around `timing.in`/`timing.out`, so the studio and renderer share them. Cross-scene/glsl transitions are not implemented.
- **GitHub Pages** serves `site/` with relative asset paths and `.nojekyll`; `.github/workflows/pages.yml` uses `upload-pages-artifact`/`deploy-pages` with the `github-pages` environment. Pages must be set to "GitHub Actions" in repo settings.

## Issues Encountered

| Issue | Resolution |
|-------|------------|
| `pnpm` is not installed (only npm 11, corepack 0.34.6). | Use npm workspaces; removed pnpm from spec/roadmap. |
| Working directory is a cluttered home folder and not a git repo. | Created an isolated `moylabs/` project folder and initialized git there. |
| The original plan used `pnpm` in design/roadmap text. | Rewrote those lines to npm workspaces for consistency. |
| WebCodecs `VideoEncoder` was `undefined` in an `about:blank` probe. | WebCodecs needs a secure context; the engine serves from `127.0.0.1`, so it works there. |
| `avc1.42001f` (Level 3.1) could not encode 1920x1080. | Levels are chosen from macroblocks/frame and macroblocks/second; 1080p goes to L4.0. |
| Running the shipped CLI through `tsx` failed with `ReferenceError: __name is not defined` inside `page.evaluate`. | esbuild's `keepNames` helper is not available in the browser; the encoder now lives in an injected script string. |

## Resources

- motlab repo: https://github.com/staryone/motlab
- motlab site: https://motlab.dev
- motlab CLI/page contract: https://raw.githubusercontent.com/staryone/motlab/main/docs/cli.md
- motlab roadmap: https://raw.githubusercontent.com/staryone/motlab/main/ROADMAP.md
- motlab project example: https://raw.githubusercontent.com/staryone/motlab/main/example/project.json
- WebCodecs `VideoEncoder`: https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder
- Playwright: https://playwright.dev/docs/api/class-playwright
- ffmpeg concat demuxer: https://ffmpeg.org/ffmpeg-formats.html#concat
- Vitest: https://vitest.dev/

## Visual/Browser Findings

- `motlab.dev` presents a three-step loop: **Write → Review → Export**, an in-page code sample (`hero.js`) with `renderAt(t)`, a scrubbable timeline mock, and a "drag a box / pencil / range" review interaction.
- The site says "motlab Studio — Coming soon" with an email waitlist, confirming the visual/cloud studio is unshipped territory.
- Design language: cream/ink/blue palette, Syne/Instrument Sans/JetBrains Mono fonts, minimal editorial layout; a mascot ("Motty").
