# Pixel pass reference

## Fast diagnosis

| Symptom | Likely cause | Fix |
|---|---|---|
| Motion stutters or “steps” | Large per-frame delta, linear easing, or motion authored at the wrong fps | Lengthen the move, change the ease, or move fewer pixels per frame |
| Camera feels nervous | Tiny alternating keyframes or conflicting eases | Use one ease family and a monotonic path; remove micro-jitter |
| Edges shimmer | Subpixel geometry, animated fractional positions, or too-thin strokes | Snap static edges; use at least 2px for moving strokes; check at 100% |
| Text looks soft | Non-integer scale, too-small type, or low bitrate | Use integer scale, raise size, add a plate, raise bitrate |
| Text vibrates during a move | Text is being resampled every frame | Keep text on integer positions for static shots; avoid slow subpixel drift under 1px/frame |
| Thin colored lines bleed | H.264 4:2:0 chroma subsampling | Use ≥2px strokes, reduce saturation contrast, or master in ProRes |
| Flat areas band | 8-bit gradient and low bitrate | Add subtle deterministic grain or dither; raise bitrate |
| Grain looks like noise | Grain too strong or bitrate too low | Keep grain subtle; raise bitrate or reduce grain |
| Alpha edges have a dark rim | Compositing against black or double-drawing | Composite once; keep edges premultiplied in the source; check on light and dark |
| Foreground and background merge | Contrast is too low under motion | Add a scrim, plate, shadow, or a larger value gap |
| The export looks worse than the preview | Preview scale differs from render scale | Compare at the same scale; set `--scale 1` for stills or use the same canvas |

## Numbers that usually hold

These are starting points, not laws. Match the brief.

| Item | Practical range |
|---|---|
| Frame rate | 30fps for graphics; 60fps for fast motion or gameplay |
| Duration | Whole frames: `round(duration * fps)` |
| Body text at 1080p | At least 28–32px; 2.5–3% of frame height |
| Titles at 1080p | 64–140px; 6–13% of frame height |
| Caption size | At least 3.5% of frame height |
| Hold for a title | At least 24–30 frames at 30fps |
| UI-scale move | 0.2–0.5s |
| Cinematic move | 0.8–2.0s |
| Camera zoom | 1.0–1.08 for a push; more only for a deliberate crash zoom |
| Camera rotation | Keep under 3° unless the shot is built around it |
| Grain | 0.04–0.12 |
| Light strength | 0.15–0.35 |
| H.264 1080p graphics | 10–16 Mbps if text and grain matter; the default 6 Mbps is a floor, not a target |
| H.264 4K graphics | 25–40 Mbps |
| Masters and alpha | ProRes 4444 |

## Geometry and type checks

- Canvas width and height must be even integers.
- At 100% zoom, a 1px line should be 1px. On canvas, draw at `x + 0.5` / `y + 0.5` for odd-width strokes.
- Rounded corners need the same radius treatment at every scale; check for flat spots at 4K.
- Images: scale by an integer factor when possible. Use high smoothing for photos; disable smoothing for pixel art. Avoid upscaling a small source beyond 2×.
- Text: check the smallest size, the longest line, and the busiest background. Keep a safe margin from the frame edge.
- Contrast: aim for 4.5:1 for body text, 3:1 for large text. Motion lowers effective contrast, so add a plate when in doubt.
- Shadows and glows should have a reason. A shadow that is too soft reads as haze; too hard reads as a sticker.

## Model-scene specifics

- Keep static layers on integer coordinates.
- Use `easeInOut` for camera and large moves; reserve `linear` for progress bars and clocks.
- Put `timing.in` / `timing.out` on whole frames when possible.
- Keep `comp.grain` and `comp.light` subtle; they are finishing, not texture packs.
- If a model scene is soft, check the canvas size and render scale before editing the layers.
- For model scenes, inspect frames in the studio or render the scene and extract frames; `moylabs stills` is for a freeform page, not a bare `.model.json`.

## Freeform specifics

- Read the current canvas size; do not assume 1920×1080.
- Set `ctx.imageSmoothingQuality = 'high'` for photographic images, and `ctx.imageSmoothingEnabled = false` for pixel art.
- Avoid `ctx.scale()` with fractional factors on text-heavy scenes; bake the intended size instead.
- Clear the full canvas every frame; leftover pixels look like ghosting in motion.
- Do not use `Math.random()` without a fixed seed. Grain and particles must be reproducible.

## Audit

Render the project, then inspect the container:

```bash
moylabs render demo --scale 2
ffprobe -v error -select_streams v:0 \
  -show_entries stream=width,height,r_frame_rate,nb_frames,pix_fmt,bit_rate \
  -of default=nw=1 out/demo.mp4
```

Extract real frames at the start, the fastest move, and the end:

```bash
ffmpeg -i out/demo.mp4 -vf "select='eq(n,0)+eq(n,45)+eq(n,89)'" \
  -fps_mode vfr out/audit-%02d.png
```

For a freeform page, a quicker check is:

```bash
moylabs stills scenes/01-title.html out/stills 0 1 2 --scale 1
```

Look for: stutter, edge shimmer, text softness, banding, alpha rims, clipped highlights, and the smallest text at phone size. Compare the audit frames with the same frame in the studio; if they differ, the scale or the asset path is wrong.

## Review notes

Use the viewer tools for the kind of problem:

- **Point** — one word, logo, or pixel-level detail.
- **Box** — a title block, a safe area, or an image.
- **Pencil** — a path, underline, or edge that must follow a shape.
- **Range** — a move, transition, or hold that is too fast, too slow, or uneven.

Name the time or frame range and the fix. “Make it smoother” is not actionable; “1.4–4.2s: camera covers 44px/frame; halve the zoom delta” is.
