"""Depth Anything V2 depth map for moylabs.

Usage: python tools/depth.py <in.png> <out.png>
"""

import sys

from PIL import Image
from transformers import pipeline


def main() -> None:
    if len(sys.argv) < 3:
        print("usage: depth.py <in.png> <out.png>", file=sys.stderr)
        raise SystemExit(2)

    source, out = sys.argv[1], sys.argv[2]
    estimator = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf")
    result = estimator(Image.open(source).convert("RGB"))
    result["depth"].save(out)
    print(f"Wrote {out}")


if __name__ == "__main__":
    main()
