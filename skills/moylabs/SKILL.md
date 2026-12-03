---
name: moylabs
description: Build and revise moylabs videos one scene at a time. Use when the user asks to create a video, motion graphic, or scene set with moylabs, or wants to iterate on numbered review notes in selection.json.
---

# moylabs

moylabs renders video from scene pages. A project is `project.json` plus scene pages that draw every frame with `window.renderAt(t)`. Prefer model scenes (`scene.model.json`) so the viewer and studio share one renderer; use a freeform `.html` page when the scene needs arbitrary canvas logic. The primary loop is one scene at a time, not generate-project-then-edit-everything.

## Workflow

1. **Find the project.** Ask for the project folder, or create one with `moylabs new <folder>`. Read `project.json`.
2. **Read the references.** Read `references/page-contract.md` before writing any scene. Read `references/cli.md` for flags.
3. **Build from the references.** Inspect the user's reference folder (images, copy, brand colors, pacing). Write scenes that match it. Model scenes compile to the same `renderAt(t)` page, so preview and render stay identical.
4. **Build one scene, not the whole project.** Start with the first unapproved scene. Model scenes compile to the same page the viewer and renderer use.
5. **Review that scene.** Run `moylabs edit <project> --scene N` (one-based). The human leaves notes on that scene. Read them with `node <skill-dir>/scripts/selection.mjs <project>` (the skill's own folder).
6. **Iterate by note number.** Address notes in order and do not silently skip one. Change only the reviewed scene unless the note names another; re-open the same scene.
7. **Move to the next scene only after approval.** Keep the notes for prior scenes intact. Export with `moylabs render <project>` when the human asks; the studio is optional.

## Install

Copy the skill into an agent skills folder:

```bash
node skills/moylabs/scripts/install.mjs .claude/skills
```

Other agents use their own folder (`.codex/skills`, `.cursor/skills`, `.opencode/skills`).

## Companion skills

- `moylabs-assets` — create 2D/3D/Blender assets (icons, sprite sheets, textures, rendered stills).
- `moylabs-styles` — apply a coherent palette, type, motion, grain, and camera recipe.
- `moylabs-pixel` — finish motion, edges, type, compositing, grain, and encoding so the render holds up at 100%.
- `moylabs-voice` — import one full ElevenLabs dialogue file with timing and sync scene durations.
- `moylabs-vfx` — add deterministic model effects (bloom, vignette, blur, chromatic, scanlines, glitch).

## Rules

- Do not change the frozen page contract (see `references/page-contract.md`).
- Canvas width and height must be even integers.
- Local-first: rendering must not need the network.
- Prefer editing model JSON for visual changes; use freeform HTML only when the model cannot express the scene.
- Treat a review note as a request to change the scene, not permission to guess the user's intent. If a note is ambiguous, ask.
