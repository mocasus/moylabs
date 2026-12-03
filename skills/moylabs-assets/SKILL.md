---
name: moylabs-assets
description: Create and organize 2D, 3D, and Blender assets for moylabs scenes — icons, illustrations, sprite sheets, textures, and rendered 3D elements. Use when a moylabs scene needs new artwork or a 3D still.
---

# moylabs assets

This skill produces local asset files that a moylabs scene references by path. It does not generate AI imagery; assets are drawn, rendered, or authored with code and local tools.

## Workflow

1. **Pick the asset type.** Flat icons/illustrations → SVG or PNG. Animation → a frame strip or sprite sheet. 3D object or lighting → Blender (or another local renderer) to a PNG or image sequence.
2. **Write into the project.** Put assets under `assets/` (for example `assets/logo.png`, `assets/walk.png`, `assets/hero/0001.png`).
3. **Reference from the scene.** Model layers use `src` relative to the project root; freeform pages use normal HTML paths. Sprite sheets need `frameWidth`, `frameHeight`, `frames`, `columns`.
4. **Verify.** `moylabs stills <page> out/stills 0 0.5 1` and inspect the frames. Keep transparent backgrounds transparent (PNG) when compositing.
5. **Keep it reproducible.** Ship the source (SVG, `.blend`, generation script), not only the rendered PNG.

## References

- `references/2d.md` — SVG/PNG, transparency, sprite-sheet layout.
- `references/3d.md` — local 3D rendering, camera/lights, image sequences.
- `references/blender.md` — a Blender headless Python template.

## Install

```bash
node scripts/install.mjs .claude/skills
```
