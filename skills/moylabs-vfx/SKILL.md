---
name: moylabs-vfx
description: Add deterministic renderer-level effects to moylabs model scenes — vignette, blur, bloom, chromatic, scanlines, and glitch. Use when a scene needs atmosphere, a screen/CRT look, a light bloom, or a controlled glitch without leaving the shared renderer.
---

# moylabs vfx

**Definition.** `moylabs-vfx` adds effects that run inside the same `renderAt(t)` page as the layers. The viewer, studio, and final render execute the same effect code. It is not a shader graph and it is not a substitute for `moylabs-styles`.

## Effect set

| Effect | Parameters | Good for |
|---|---|---|
| `vignette` | `amount`, `radius`, `softness` | focus, darkening the edges |
| `blur` | `radius`, `amount` | defocus, dream, depth separation |
| `bloom` | `strength`, `radius`, `threshold` | light bleed, glow, screen energy |
| `chromatic` | `amount`, `angle` | lens split, glitch, title impact |
| `scanlines` | `amount`, `spacing`, `speed` | CRT, monitor, retro UI |
| `glitch` | `amount`, `seed`, `bands` | controlled corruption, transitions |

```json
{
  "comp": {
    "grain": 0.05,
    "effects": [
      { "type": "bloom", "strength": 0.3, "radius": 16 },
      { "type": "vignette", "amount": 0.3, "radius": 0.7, "softness": 0.5 }
    ]
  }
}
```

## Workflow

1. Add effects to `comp.effects` in the model. They run in array order after the layers and before light/grain.
2. Keep the first pass quiet: one or two effects, not all six.
3. Preview at the real scale; effects are easy to overdo in a fit-to-window view.
4. Check the first, middle, and last frame. Glitch must be deterministic; keep `seed` fixed.
5. Run the `moylabs-pixel` pass: check text edges, banding, and bitrate after the effect.
6. If a scene needs something outside this set, use a freeform canvas page; do not add a second renderer.

## Recipes

- **Subtle film:** `vignette 0.22`, `bloom 0.18 radius 12`, grain `0.04`.
- **Monitor/CRT:** `scanlines 0.16 spacing 3 speed 1`, `vignette 0.28`, slight `bloom 0.2`.
- **Title impact:** `chromatic 1–3` with `bloom 0.35`; keep text at least 2px strokes.
- **Controlled glitch:** `glitch 0.2–0.35 bands 6–12 seed 7` for 2–4 frames; not a permanent texture.
- **Dream:** `blur 2–4 amount 0.35`, `bloom 0.3`, low grain.

## Rules

- Effects are deterministic: never use unseeded random or wall-clock time.
- Keep `chromatic` under 2px for readable text; under 4px for titles.
- Do not use `blur` on the whole scene when only one layer should be soft; use a freeform page or a separate layer for that.
- VFX is not style. The palette and type stay with `moylabs-styles`.
- Check 1080p render time; large blur radii and many glitch bands are the expensive parts.
- Preview parity is mandatory: if the viewer and render differ, the effect is in the wrong layer.

## Install

```bash
node scripts/install.mjs .claude/skills
```
