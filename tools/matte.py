"""Background matte for moylabs (rembg / u2net).

Usage: python tools/matte.py <in.png> <out.png>
"""

import os
import sys

from PIL import Image
from rembg import new_session, remove


def main() -> None:
    if len(sys.argv) < 3:
        print("usage: matte.py <in.png> <out.png>", file=sys.stderr)
        raise SystemExit(2)

    source, out = sys.argv[1], sys.argv[2]
    session = new_session(os.environ.get("REMBG_MODEL", "u2netp"))
    result = remove(Image.open(source), session=session)
    result.save(out)
    print(f"Wrote {out}")


if __name__ == "__main__":
    main()
