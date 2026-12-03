# Review notes (`selection.json`)

The human reviews a project with `moylabs edit <project>`. Notes are saved to `<project>/selection.json`:

```json
{
  "project": "project.json",
  "scene": "scenes/01-title.html",
  "frame": 12,
  "time": 0.4,
  "marks": [
    { "id": "a1", "type": "point", "x": 640, "y": 360, "note": "make the title bigger", "frame": 12, "time": 0.4 },
    { "id": "a2", "type": "box", "x": 100, "y": 80, "w": 400, "h": 220, "note": "tighten this block", "frame": 18, "time": 0.6 }
  ]
}
```

- Notes are numbered in file order. Read them with `node skills/moylabs/scripts/selection.mjs <project>`.
- `type`: `point` (click) or `box` (drag). `x`/`y`/`w`/`h` are canvas pixels.
- `frame` and `time` locate the note in the scene.
- `selection/` may contain a PNG snapshot per note for visual context.

When iterating, address notes by number in order. If two notes conflict, ask which wins. Do not delete notes unless the human asks.
