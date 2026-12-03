# Review notes (`selection.json`)

The human reviews one scene with `moylabs edit <project> --scene N`. Notes are saved to `<project>/selection.json`, keyed by scene:

```json
{
  "version": 2,
  "project": "project.json",
  "scenes": {
    "scenes/01-title.model.json": {
      "frame": 12,
      "time": 0.4,
      "marks": [
        { "id": "a1", "type": "point", "x": 640, "y": 360, "note": "make the title bigger", "frame": 12, "time": 0.4 },
        { "id": "a2", "type": "box", "x": 100, "y": 80, "w": 400, "h": 220, "note": "tighten this block", "frame": 18, "time": 0.6 }
      ]
    }
  }
}
```

- Old v1 files (`{ project, scene, frame, time, marks }`) still load as one scene. New writes use v2.
- Notes are numbered globally in scene order. Read them with `node <skill-dir>/scripts/selection.mjs <project>`.
- `type`: `point` (click), `box` (drag), `pencil` (stroke, `points` in canvas pixels), or `range` (`time` to `endTime`).
- `frame` and `time` locate the note in the scene.
- `selection/` may contain a PNG snapshot per note for visual context.

When iterating, address notes by number in order and edit only the scene named on the line. If two notes conflict, ask which wins. Do not delete notes unless the human asks.
