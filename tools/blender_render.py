"""Headless Blender still or turntable render for moylabs.

Usage: blender -b scene.blend -P tools/blender_render.py -- out/name
"""

import os
import sys

import bpy

out = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
scene = bpy.context.scene
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.film_transparent = True

scene.render.filepath = out + ".png"
bpy.ops.render.render(write_still=True)
print(f"Wrote {out}.png")
