# Scene-first review loop with ElevenLabs dialogue and VFX — Design Spec

- **Status:** Approved (2026-12-04)
- **Repo:** `moylabs`
- **Chosen approach:** One full ElevenLabs dialogue file with timestamps, scene-first review, and renderer-level VFX.

---

## 1. Intent

Move the product loop from:

`AI Agent → Generate Project → Visual Studio → Edit → Render → Export`

to:

`AI Agent → Generate Scene → Review → Give Feedback → Regenerate → Export`

The user supplies a prompt and a brief. The agent writes a storyboard, turns it into one ElevenLabs dialogue file, times the scenes to that file, builds one scene at a time, opens the real scene for review, reads the notes, regenerates only that scene, and exports when the user says so. The studio remains available, but it is no longer a required step.

Why: the current loop asks a non-coder to learn a visual editor to get a good result. The stronger loop is a tight agent conversation around one scene at a time. It also makes review feedback cheaper: one scene changes, not the whole project.

## 2. Goals

1. **Brief-first authoring.** `brief.md` plus the user's prompt is enough to start. The agent writes and maintains `storyboard.json`.
2. **One full dialogue file.** The user gets one continuous ElevenLabs audio file, not one file per scene.
3. **Timing from ElevenLabs.** One API call returns the audio plus line-level timing. When the API key is unavailable, a full audio file plus SRT/JSON timing is imported instead.
4. **Scene-by-scene review.** The viewer opens at a selected scene with the global audio offset correctly, notes persist per scene, and the agent patches only that scene.
5. **Renderer-level VFX.** A small, deterministic effect set in the model (`comp.effects`) that previews in the viewer/studio and renders identically.
6. **One shared renderer.** VFX and audio do not create a second preview path. The scene page contract stays frozen.
7. **Agent skill coverage.** `moylabs` owns the loop; `moylabs-voice` owns ElevenLabs generation/import and timing; `moylabs-vfx` owns effect recipes; `moylabs-pixel` finishes motion, type, compositing, and encode.

## 3. Non-goals (v1)

- A full NLE, multi-track editor, or replacement for Premiere/Resolve.
- AI image or video generation.
- A cloud rendering backend.
- Voice cloning, multi-speaker direction inside moylabs beyond mapping a speaker to an ElevenLabs voice ID, or automatic dubbing of arbitrary footage.
- Local MMS/Piper generation. Deferred.
- Word-level caption styling. Line-level SRT is enough for v1.
- A shader graph or node editor.
- Studio editing for every new effect. Agents own the model effects in v1.
- Automatic approval. A human still reviews and exports.

## 4. Anti-goals

- Forcing the user into the visual studio before they can see a scene.
- Regenerating the whole project for a one-line note.
- A TTS provider key or network call as a requirement to render.
- A VFX preview that differs from the final render.
- Effects that are non-deterministic across runs.
- Adding a feature that breaks freeform scenes or the frozen scene contract.
- Pretending an untimed full audio file is in sync.

## 5. Constraints

- Node.js >= 24; Chrome/Chromium; `ffmpeg` and `ffprobe`.
- TypeScript strict; no `any` in exported signatures.
- The scene contract stays frozen: `<canvas id="c">`, `renderAt(t)`, `TOTAL`, `ready`, `EVENTS`, `?t=`, `?scale=`, `SCENE_START`.
- Canvas dimensions stay even integers.
- Rendering never requires the network. Audio is generated once, stored in the project, and cached.
- ElevenLabs generation runs only through the explicit `dialogue generate` path with `ELEVENLABS_API_KEY`. No key is written into the project, logs, or timeline.
- The API path uses `POST /v1/text-to-dialogue/with-timestamps`, which returns `audio_base64`, `voice_segments` (including `dialogue_input_index`, start, end), and character alignment.
- VFX must be deterministic. Any noise/glitch uses a fixed seed and a frame/time value.
- Per-scene review data must not lose notes when the user switches scenes.
- Timeline scene durations must match the actual model `duration` values; `dialogue sync --apply` is the one writer.

## 6. Approaches considered

| Approach | What it means | Trade-off | Verdict |
|---|---|---|---|
| **One full file + API timestamps (chosen)** | Agent builds the dialogue from the storyboard, calls ElevenLabs once, stores one audio file plus line timing, and maps lines to scenes. | Best user experience and exact sync; requires a key and network only at generation time. | Chosen. |
| **One full file + imported SRT/JSON** | Same timeline model, but the user generates and exports in the ElevenLabs UI and hands over audio + timing. | No key in moylabs; depends on the user's export and line-count match. | Supported fallback. |
| **Per-scene audio files** | One file per scene, no timestamps needed. | Simple sync; more files to manage and not what the user wants. | Not the primary path. |
| **One full file, no timing** | Import audio only. | Scenes cannot be synced; the review loop becomes guesswork. | Rejected. |

## 7. User experience

The user writes:

```md
# Brief
Goal: a 30-second launch video for a local coffee brand
Audience: cafe owners
Language: Indonesian
Tone: warm, precise, not salesy
Must include: the roastery, the morning rush, the subscription
Avoid: stock-photo smiles, neon colors
References: references/
```

The agent then:

1. Writes `storyboard.json` with scenes, lines, speakers, and ElevenLabs voice IDs; asks for a quick approval.
2. Runs `moylabs dialogue generate demo` (or asks the user to import a full file + timing).
3. Runs `moylabs dialogue sync demo --apply` to write the scene timeline and set model durations.
4. Builds scene 1 with the visual and VFX.
5. Opens the viewer at scene 1; the global audio starts at that scene's offset.
6. Reads the notes, changes only scene 1, and reopens.
7. Repeats for each scene.
8. Exports only after the user says “render/export”.

The user never has to open the studio, edit JSON, split audio, or run a render command for the review loop.

## 8. Files and contracts

### `brief.md`

Root-level, human-authored or agent-drafted for approval. Suggested sections: goal, audience, duration, language, tone, must include, avoid, references.

### `storyboard.json`

Agent-authored, root-level. A planning file, not a render input.

```json
{
  "version": 1,
  "fps": 30,
  "canvas": { "width": 1920, "height": 1080 },
  "dialogue": {
    "provider": "elevenlabs",
    "language": "id",
    "model": "eleven_v3",
    "voices": {
      "Narrator": "voice_id_here",
      "Barista": "voice_id_here"
    }
  },
  "scenes": [
    {
      "id": "01-hook",
      "purpose": "name the problem",
      "duration": 3.2,
      "lines": [{ "speaker": "Narrator", "text": "Setiap pagi dimulai dari satu keputusan." }],
      "visual": "close macro of beans, slow push-in",
      "effects": ["bloom", "vignette"],
      "status": "draft"
    }
  ]
}
```

`duration` is a target until the dialogue is generated. After sync it follows the real voice timing. `status` moves through `draft → review → approved`; it is advisory in v1.

### `.moylabs/dialogue.json`

Generated or imported timing data. One entry per flattened line, in storyboard order.

```json
{
  "version": 1,
  "audio": "audio/dialogue.mp3",
  "duration": 31.4,
  "source": "elevenlabs-api",
  "lines": [
    { "index": 0, "text": "Setiap pagi dimulai dari satu keputusan.", "start": 0.0, "end": 2.6 }
  ]
}
```

`source` is `elevenlabs-api`, `elevenlabs-import`, or `srt`. The line `index` is the same `dialogue_input_index` ElevenLabs returns.

### `.moylabs/timeline.json`

Derived by `dialogue sync`. The viewer and render validation read it.

```json
{
  "version": 1,
  "audio": "audio/dialogue.mp3",
  "scenes": [
    { "id": "01-hook", "path": "scenes/01-hook.model.json", "start": 0.0, "end": 3.1, "duration": 3.1 }
  ]
}
```

### Per-scene review data

`selection.json` becomes scene-keyed. Existing v1 files remain readable.

```json
{
  "version": 2,
  "project": "project.json",
  "scenes": {
    "scenes/01-hook.model.json": {
      "frame": 42,
      "time": 1.4,
      "marks": []
    }
  }
}
```

The viewer reads and writes the current scene only. Switching scenes never overwrites another scene's notes. The review script reads all scenes.

## 9. Scene-first workflow

### Viewer

- Add `--scene <n>` to `moylabs edit` / `moylabs start`.
- Load the requested scene index; keep the sidebar.
- Read `.moylabs/timeline.json`; play the global audio at `scene.start + localTime`.
- Persist notes under the scene key.
- Keep the existing live reload and `working` status.

### Review loop

1. Agent sets `working`.
2. Agent writes or patches one scene.
3. Viewer reloads that scene at the current time, with the correct audio offset.
4. User leaves point/box/pencil/range notes.
5. Agent reads notes for that scene.
6. Agent edits only that scene and clears `working`.
7. Repeat until approved.
8. Export the project when the user asks.

No full-project regeneration for a scene note. `render --only` remains available for a quick CLI preview.

## 10. Dialogue

### Generate from the storyboard (preferred)

```bash
moylabs dialogue generate <project>
```

1. Read `storyboard.json`.
2. Flatten lines in scene order.
3. Map each `speaker` to a voice ID from `dialogue.voices`.
4. POST the inputs to ElevenLabs `text-to-dialogue/with-timestamps`.
5. Write `audio/dialogue.mp3` and `.moylabs/dialogue.json`.
6. Print the manifest and the estimated scene spans.

This path needs `ELEVENLABS_API_KEY`. If it is missing, print the import instructions and exit without changing project files.

### Import a full file from the ElevenLabs UI

```bash
moylabs dialogue import <project> --audio <file> [--timing <file>]
```

- `--timing` accepts an SRT or the ElevenLabs timing JSON.
- The number of SRT cues must match the number of flattened storyboard lines. A mismatch is an error with both counts; the audio is still copied so the user does not have to re-export.
- If the UI gives no timing, the command refuses to build a timeline and explains the two working choices: export timing, or use per-scene files (not the v1 primary path).

### Sync the timeline

```bash
moylabs dialogue sync <project> [--apply]
moylabs dialogue check <project>
```

- `sync` groups lines by scene, computes each scene's `start`, `end`, and `duration`, and writes `.moylabs/timeline.json`.
- `sync --apply` also sets each model scene's `duration` and replaces the single global narration track in `project.json.audio` at `start: 0`. It preserves music tracks.
- Freeform scenes can be timed but not rewritten; `--apply` reports them and asks for a manual `TOTAL` update.
- `check` fails if a model scene's duration differs from the timeline, or if the audio file is missing. `render` can call the same check and warn before encoding.

### SRT

Use SRT cue start/end times for line timing. Speaker names come from the storyboard lines by index. No word-level alignment in v1.

## 11. VFX

### Model shape

```json
{
  "comp": {
    "grain": 0.06,
    "light": { "x": 900, "y": 120, "radius": 600, "strength": 0.25 },
    "effects": [
      { "type": "bloom", "strength": 0.35, "radius": 18, "threshold": 0.55 },
      { "type": "chromatic", "amount": 0.6, "angle": 0 },
      { "type": "vignette", "amount": 0.35, "radius": 0.75, "softness": 0.5 }
    ]
  }
}
```

### Effect set v1

| Effect | Parameters | Notes |
|---|---|---|
| `vignette` | `amount`, `radius`, `softness` | Darkens the edges; no readback needed |
| `blur` | `radius`, `amount` | Full-frame defocus; use sparingly |
| `bloom` | `strength`, `radius`, `threshold` | Blurred screen/lighter pass; threshold is approximated in canvas |
| `chromatic` | `amount`, `angle` | Offset red/blue passes; keep under 2px for text scenes |
| `scanlines` | `amount`, `spacing`, `speed` | CRT texture; deterministic |
| `glitch` | `amount`, `seed`, `bands` | Seeded slice offsets; deterministic per frame |

### Order and implementation

1. Draw layers through the camera.
2. Apply `comp.effects` in array order on an offscreen canvas.
3. Apply existing `light`.
4. Apply existing `grain`.
5. Draw the result to the scene canvas.

V1 uses Canvas 2D offscreen compositing (`ctx.filter` for blur, `screen`/`lighter` for bloom and channel offsets). A WebGL pass is deferred until an effect cannot be expressed cleanly. Effects are model-only in v1; freeform pages can already draw anything in canvas.

### Determinism and performance

- Glitch randomness uses a fixed seed and the frame index.
- No effect reads wall-clock time or `Math.random()` without a seed.
- Test at 1080p; effects should stay under a frame-time budget that does not blow up render time.
- Keep alpha and color behavior identical in the viewer, studio, and renderer.

## 12. Skills

- **`moylabs`:** brief → storyboard → dialogue → scene loop → review → export. Studio is optional.
- **`moylabs-voice` (new):** storyboard lines, speaker/voice mapping, ElevenLabs generate/import, timing, SRT, sync, and the no-timing error.
- **`moylabs-vfx` (new):** effect recipes, safe amounts, performance, and the rule that preview and render must match.
- **`moylabs-pixel`:** runs after VFX/audio to catch stutter, banding, soft type, and codec artifacts.
- **`moylabs-styles`:** stays the art-direction owner; VFX is not a style.

The base skill routes to the companions and never asks the user to learn the studio.

## 13. Testing and acceptance

### Acceptance

- [ ] `moylabs edit demo --scene 2` opens scene 2; notes for scene 1 survive switching.
- [ ] The viewer previews a `.model.json` scene with the global audio offset and VFX, not the raw JSON.
- [ ] `dialogue generate` is mocked in CI; it reads only `ELEVENLABS_API_KEY`, never logs it, and writes audio + line timing.
- [ ] `dialogue import --audio full.mp3 --timing full.srt` maps cues to storyboard lines and writes the same timing shape.
- [ ] A line-count mismatch fails clearly and does not build a timeline.
- [ ] Full audio without timing is rejected with a clear next step.
- [ ] `dialogue sync --apply` sets scene durations, writes one global audio track at `start: 0`, preserves music, and reports freeform scenes.
- [ ] `dialogue check` fails when a scene duration drifts from the timeline.
- [ ] All six effects validate in the model schema and render deterministically.
- [ ] A scene with dialogue + at least three effects renders to 1080p H.264.
- [ ] Viewer, studio, and renderer show the same effect frame (SSIM check or pixel diff within tolerance).
- [ ] A one-scene note changes only that scene; `working` shows and clears.

### Test strategy

- Unit: dialogue args, line flattening, speaker/voice mapping, SRT parser, timing math, timeline apply, effect schema, deterministic glitch sampling.
- Integration: fixture audio + SRT/JSON; mocked ElevenLabs response; no live API call and no key in CI.
- Render: each effect at a fixed frame twice, byte or pixel identical; a dialogue+effects scene through `render` to ffprobe.
- UI: `--scene` load, global audio offset, and per-scene note persistence.

## 14. Phases

| Phase | Scope | Rough size |
|---|---|---|
| A | Brief/storyboard, per-scene review storage, viewer model preview, `edit --scene` | 3–5 days |
| B | `dialogue generate/import/sync/check`, timing, global audio offset, scene duration apply | 4–6 days |
| C | `comp.effects` schema + six effects + determinism/perf tests | 4–6 days |
| D | Demo with ElevenLabs dialogue and VFX, docs/site, release | 2–3 days |

Phase A is useful on its own. Do not start C until A/B acceptance passes.

## 15. Left to the builder

- Exact ElevenLabs model/voice defaults and retry behavior.
- SRT cue mapping when line counts differ (v1 errors; a mapping file can come later).
- Whether `bloom` threshold is approximated in Canvas 2D or deferred to a later WebGL pass.
- Effect parameter clamps and the frame-time budget.
- Migration details for existing `selection.json` v1 files.
- The first demo brief and storyboard content.

## 16. Risks

- **One file + no timing.** The design refuses this because the loop cannot judge sync. The import path must make the fix obvious.
- **SRT line mismatch.** ElevenLabs may merge or split lines; v1 fails loudly rather than guessing.
- **API key handling.** Key is env-only, used once at generation, and never logged. A missing key falls back to import.
- **Timeline drift.** Model durations must match the timeline; `dialogue check` is the guard.
- **VFX performance.** Full-frame blur at 4K can be slow; cap radius and document the settings.
- **Preview parity.** Effects must live in the shared runtime, not in a viewer-only overlay.
- **Review storage migration.** A wrong migration loses notes; test v1 and v2 reads.
- **Scope.** Dialogue timing, VFX, and the loop are three features. Ship A/B before C if the schedule tightens.
