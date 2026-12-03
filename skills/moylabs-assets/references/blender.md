# Blender headless template

Render a still or an image sequence from a `.blend` without opening the UI:

```bash
blender -b scene.blend -P render.py -- out/hero
```

`render.py`:

```python
import bpy
import sys

out = sys.argv[sys.argv.index("--") + 1]
scene = bpy.context.scene
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.film_transparent = True

# Still:
scene.render.filepath = out + ".png"
bpy.ops.render.render(write_still=True)

# Or an image sequence:
# scene.render.filepath = out + "/"
# scene.frame_start = 1
# scene.frame_end = 24
# bpy.ops.render.render(animation=True)
```

- Use `RGBA` + `film_transparent` for assets that composite over a scene.
- Keep the resolution fixed and even (for example `1920x1080`).
- Commit the `.blend` and `render.py`; treat PNGs as build output.
- For a turntable, animate the object (not the world) and render a numbered sequence.
