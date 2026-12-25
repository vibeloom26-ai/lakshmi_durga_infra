"""Spread the corridor's far-room swap over about thirty frames.

The generated shot-5 clip replaces the room at the end of the corridor within
three frames (41-43). The old and new far rooms are tracked, scaled to each
frame and dissolved gradually; everything nearer the camera is left as shot.

Usage: python scripts/blend-far-room.py <output folder>
"""
import sys
from pathlib import Path

import cv2 as cv
import numpy as np

SHOT = Path(__file__).resolve().parents[1] / "public/walkthrough/shot-5"
START, OLD, NEW, END = 20, 40, 45, 52
# Far room in the OLD frame, between the glass wall and the planter's post.
LEFT, TOP, RIGHT, BOTTOM = 374, 176, 519, 301


def read(i):
    return cv.imread(str(SHOT / f"{i}.webp"))


def track(ref, frames):
    """Similarity (scale, dx, dy) taking the far room in ref to each frame."""
    base = cv.cvtColor(read(ref), cv.COLOR_BGR2GRAY)
    mask = np.zeros_like(base)
    mask[TOP + 40:BOTTOM - 20, LEFT + 22:RIGHT - 8] = 255
    points = cv.goodFeaturesToTrack(base, 150, 0.01, 4, mask=mask)
    out, current, previous = {ref: (1.0, 0.0, 0.0)}, points, base
    for i in frames:
        image = cv.cvtColor(read(i), cv.COLOR_BGR2GRAY)
        moved, ok, _ = cv.calcOpticalFlowPyrLK(previous, image, current, None, winSize=(21, 21))
        ok = ok.ravel() == 1
        points, current = points[ok], moved[ok]
        m, _ = cv.estimateAffinePartial2D(points, current, ransacReprojThreshold=1.5)
        out[i] = (float(np.hypot(m[0, 0], m[1, 0])), float(m[0, 2]), float(m[1, 2]))
        previous = image
    return out


def main(folder):
    folder.mkdir(parents=True, exist_ok=True)
    seen = track(OLD, range(OLD - 1, START - 1, -1))
    keys = np.array(sorted(seen))
    # Smooth walking motion: fit it, then carry it past the swap.
    fits = [np.polyfit(keys - OLD, [np.log(seen[k][0]) if j == 0 else seen[k][j] for k in keys], 2)
            for j in range(3)]

    def place(i):
        s = np.exp(np.polyval(fits[0], i - OLD) - np.polyval(fits[0], 0))
        dx, dy = (np.polyval(f, i - OLD) - np.polyval(f, 0) for f in fits[1:])
        return np.array([[s, 0, dx], [0, s, dy], [0, 0, 1]])

    old, new = read(OLD), read(NEW)
    height, width = old.shape[:2]
    region = np.zeros((height, width), np.float32)
    region[TOP:BOTTOM, LEFT:RIGHT] = 1
    region = cv.GaussianBlur(region, (0, 0), 4)
    warp = lambda image, m: cv.warpPerspective(image, m, (width, height), flags=cv.INTER_CUBIC,
                                               borderMode=cv.BORDER_REPLICATE).astype(np.float32)
    for i in range(START, END + 1):
        t = (i - START) / (END - START)
        t = t * t * (3 - 2 * t)
        frame = read(i).astype(np.float32)
        before = frame if i <= OLD else warp(old, place(i))
        after = frame if i >= NEW else warp(new, place(i) @ np.linalg.inv(place(NEW)))
        weight = cv.warpPerspective(region, place(i), (width, height))[..., None]
        mixed = before * (1 - t) + after * t
        out = frame * (1 - weight) + mixed * weight
        cv.imwrite(str(folder / f"{i}.png"), np.clip(out, 0, 255).astype(np.uint8))
    print("scale at start/new/end", *(round(place(i)[0, 0], 3) for i in (START, NEW, END)))


main(Path(sys.argv[1]))
