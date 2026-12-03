---
name: moylabs-pixel
description: Make moylabs renders smooth, sharp, and clean at the pixel level. Use when motion stutters, edges shimmer, text looks soft, contrast is muddy, grain is noisy, or a render needs a final quality pass before export.
---

# moylabs pixel

**Definition.** `moylabs-pixel` is the finishing skill for image and motion quality. It starts with a scene that already has content and a look, then removes what makes a render feel cheap: uneven motion, soft or shimmering edges, unreadable type, muddy contrast, noisy grain, and codec artifacts.

It does not choose the story, the assets, or the art direction. It protects them frame by frame.

## What it owns

- Motion continuity: frame pacing, easing, camera speed, and holds.
- Geometry: integer placement, hairline strokes, image scale, and aspect.
- Type: size, weight, tracking, baseline, and contrast against the moving background.
- Compositing: alpha edges, overlap, scrims, and seams.
- Finishing: grain, light, banding, bitrate, and codec choice.
- The final audit: inspect real frames, not the fit-to-window preview.

## How it differs from the other skills

| Skill | Owns | Question it answers |
|---|---|---|
| `moylabs` | Project, scenes, contract, render, review loop | What are we making, and how does it ship? |
| `moylabs-assets` | Images, sprites, textures, 3D stills | What is in the frame? |
| `moylabs-styles` | Palette, type pairing, motion language, grain/camera recipe | What does it feel like? |
| `moylabs-pixel` | Motion smoothness, edge quality, type crispness, compositing, encode | Does it hold up when played at 100%? |

A useful split: `moylabs-styles` decides “slow cinematic push-in, 8% grain, warm silver”; `moylabs-pixel` checks whether the push moves evenly, whether the grain survives the bitrate, and whether the small text still reads on a phone.

Use the skills in this order: **moylabs → assets → styles → pixel → review**. A pixel pass is not a substitute for a style; a style is not a substitute for a clean render.

## Workflow

1. **Lock the target.** Set the base canvas, fps, duration, and output scale before tuning. Keep canvas dimensions even. Prefer 1920×1080 at 30fps for graphics, 60fps when the motion is fast, and 3840×2160 only when the source can support it.
2. **Do a motion pass.** Inspect the first frame, the middle, the last frame, and three consecutive frames around the fastest move. Fix stutter, jumps, and competing easings before touching color.
3. **Do a geometry pass.** Check hairlines, borders, text baselines, image scale, and rounded corners at 100%. Snap what should be crisp; leave what should move smooth.
4. **Do a type pass.** Verify the smallest text at the actual watch size. Add a quiet plate or scrim when the background moves under it.
5. **Do a finish pass.** Tune grain and light for banding and texture, then choose codec and bitrate for the content.
6. **Audit the export.** Render, probe the file, extract a few real frames, and compare them with the intended look.
7. **Report in pixels.** A review note should name the frame or range and the exact fix, for example “range 1.4–4.2s: camera moves 9px/frame; halve the zoom delta or lengthen the move”.

## Rules

- Do not change copy, assets, or the chosen style during a pixel pass. If the fix requires a new look, hand it back to `moylabs-styles`.
- Do not break the frozen page contract. A pixel pass is not permission to change `renderAt(t)`, `TOTAL`, `ready`, or the canvas size.
- Prefer integer geometry for static edges and text. Use half-pixel offsets for a true 1px stroke on canvas.
- Judge text at 100% and at phone size, not only in the fit-to-window preview.
- One variable per pass. Re-render and compare before stacking more changes.
- Local-first and deterministic: no network, no time-of-day, no random seed without a fixed value.

## References

- `references/pixel-pass.md` — symptom-to-fix table, concrete thresholds, frame audit commands, and export guidance.

## Install

```bash
node scripts/install.mjs .claude/skills
```
