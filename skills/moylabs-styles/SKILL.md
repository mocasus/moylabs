---
name: moylabs-styles
description: Apply a named visual style to moylabs scenes with concrete palettes, typography, motion, grain, and camera recipes (editorial, cinematic, brutalist, soft). Use when a scene needs a coherent look instead of ad-hoc choices.
---

# moylabs styles

A style is a small set of decisions: palette, type, spacing, motion, and finishing (grain/light/camera). Pick one, apply it consistently, and do not mix two styles in one scene unless the brief says so.

## Workflow

1. **Choose a style** from `references/styles.md` (or derive a new one and add it there).
2. **Set the model defaults:** background, text color/font, and a single accent.
3. **Apply motion:** one easing family and one duration scale for the whole scene.
4. **Finish:** a little grain and light go a long way; keep the camera moves slow.
5. **Verify** with `moylabs stills` at the first, middle, and last frame.

## Rules

- One accent color, one heading family, one body family.
- Motion duration should match the style (editorial is quick; cinematic is slow).
- Contrast is not optional: body text must stay readable over the background.
- Prefer fewer, larger elements over many small ones.

## References

- `references/styles.md` — palettes, type, motion, and finishing per style.

## Install

```bash
node scripts/install.mjs .claude/skills
```
