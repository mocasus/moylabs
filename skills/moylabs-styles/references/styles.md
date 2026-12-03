# Style recipes

Each recipe is a starting point for a model scene. Colors are hex; fonts are CSS stacks.

## Editorial

- **Palette:** paper `#F4F2ED`, ink `#1D1D1F`, accent `#2C6FE0`.
- **Type:** a strong sans for headings (`700`), a neutral sans for body; generous margins.
- **Motion:** fast and restrained — 200–400 ms, `easeOut`; no bounce.
- **Finishing:** no grain; a soft light from the top-left; static camera.
- **Use for:** explainers, product copy, docs-style videos.

## Cinematic

- **Palette:** near-black `#0B0B0C`, warm white `#F2EDE4`, amber accent `#E0A458`.
- **Type:** wide tracking on a single hero line; body copy is rare.
- **Motion:** slow — 800–1600 ms, `easeInOut`; subtle scale/pan.
- **Finishing:** grain 0.25–0.45, a low warm light, slow camera push-in.
- **Use for:** teasers, title sequences.

## Brutalist

- **Palette:** off-white `#F7F7F5`, black `#0A0A0A`, one saturated accent (`#FF4D2E`).
- **Type:** heavy, tight, oversized; hard edges; visible grid.
- **Motion:** snappy — 120–220 ms, `easeOut`; cuts rather than fades.
- **Finishing:** no grain, no soft light; maybe a hard shadow.
- **Use for:** launches, bold statements, social cuts.

## Soft

- **Palette:** blush `#F6E7E1`, deep brown `#3B2A26`, sage accent `#8FA98A`.
- **Type:** humanist sans, medium weight, roomy line height.
- **Motion:** gentle — 500–900 ms, `easeInOut`; small offsets.
- **Finishing:** light grain 0.1–0.2, a wide soft light, static camera.
- **Use for:** lifestyle, wellness, calm explainers.

## Applying a recipe

```json
{
  "background": "#F4F2ED",
  "comp": { "grain": 0, "light": { "x": 320, "y": 120, "radius": 320, "color": "#ffffff", "strength": 0.25 } },
  "camera": { "zoom": 1.04, "keyframes": { "zoom": [ { "t": 0, "value": 1 }, { "t": 3, "value": 1.04, "ease": "easeInOut" } ] } }
}
```

Keep the palette to three colors, pick one easing family, and verify contrast on the final frames.
