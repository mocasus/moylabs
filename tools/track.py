"""Sparse optical-flow point tracking for moylabs (OpenCV Lucas-Kanade).

Usage: python tools/track.py <in.mp4> <out.json>

Output: {"fps": 30, "frames": [{"t": 0.0, "points": [[x, y], ...]}, ...]}
"""

import json
import sys

import cv2


def main() -> None:
    if len(sys.argv) < 3:
        print("usage: track.py <in.mp4> <out.json>", file=sys.stderr)
        raise SystemExit(2)

    source, out = sys.argv[1], sys.argv[2]
    capture = cv2.VideoCapture(source)
    ok, frame = capture.read()
    if not ok:
        raise SystemExit(f"cannot read {source}")

    fps = capture.get(cv2.CAP_PROP_FPS) or 30
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    points = cv2.goodFeaturesToTrack(gray, maxCorners=64, qualityLevel=0.01, minDistance=8)
    if points is None:
        raise SystemExit("no features to track")

    frames = []
    index = 0
    while True:
        ok, frame = capture.read()
        if not ok:
            break
        next_gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        next_points, status, _ = cv2.calcOpticalFlowPyrLK(gray, next_gray, points, None)
        keep = status.flatten() == 1
        tracked = next_points[keep]
        frames.append(
            {
                "t": round(index / fps, 3),
                "points": [[round(float(x), 2), round(float(y), 2)] for x, y in tracked.reshape(-1, 2)],
            }
        )
        points = tracked.reshape(-1, 1, 2)
        gray = next_gray
        index += 1
        if len(points) < 4:
            break

    capture.release()
    with open(out, "w", encoding="utf-8") as handle:
        json.dump({"fps": fps, "frames": frames}, handle)
    print(f"Wrote {out} ({len(frames)} frames)")


if __name__ == "__main__":
    main()
