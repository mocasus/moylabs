# Model scenes (`scene.model.json`)

A model scene is structured JSON. The SDK compiles it to the same `renderAt(t)` page the engine already renders, so the studio preview and the MP4 match.

```json
{
  "version": 1,
  "canvas": { "width": 640, "height": 360 },
  "duration": 2,
  "background": "#F4F2ED",
  "layers": [
    { "id": "title", "type": "text", "x": 64, "y": 210, "text": "Every scene is a model.",
      "font": "700 48px sans-serif", "color": "#1D1D1F" },
    { "id": "dot", "type": "ellipse", "x": 520, "y": 120, "width": 80, "height": 80, "fill": "#2C6FE0",
      "keyframes": { "y": [ { "t": 0, "value": 160 }, { "t": 1, "value": 120, "ease": "easeInOut" }, { "t": 2, "value": 160 } ] } }
  ]
}
```

- Layer types v1: `rect`, `ellipse`, `text`, `image`, `sprite`, `video`, `group`.
- `video` layers decode a local clip in-page (mediabunny) and draw the frame at `start + t`.
- `sprite` layers draw from a sheet: `src`, `frameWidth`, `frameHeight`, `frames`, `frameRate`, `columns`, `start`.
- `comp` adds frame effects: `{ "grain": 0..1, "light": { "x", "y", "radius", "color", "strength" }, "effects": [] }`. Grain is deterministic per time.
- `comp.effects` runs in array order after the layers, before light/grain: `vignette`, `blur`, `bloom`, `chromatic`, `scanlines`, `glitch`. Effects are deterministic and shared by viewer, studio, and render. Use `moylabs-vfx` for recipes.
- `camera` looks at `(x, y)` (default: canvas center) with `zoom` and `rotation`; numeric props can be keyframed. The studio edits the static camera.
- Keyframeable numeric props: `x`, `y`, `scale`, `rotation`, `opacity`.
- `timing`: `{ "in": seconds, "out": seconds }` controls visibility.
- `ease`: `linear`, `easeIn`, `easeOut`, `easeInOut`, or a cubic-bezier array `[x1, y1, x2, y2]`.
- `group` layers draw their `children` relative to the group transform.
- `image` layers preload `src` before `ready` resolves.

Name scenes `*.model.json` in `project.json` so the engine and studio treat them as models. Name anything else `.html` for a freeform page.
