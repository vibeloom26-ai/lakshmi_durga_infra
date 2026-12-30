"""Turn the generated move into the boardroom into route frames.

The clip glides in from the doorway where shot-6 ends; the route plays it in and
back out, so shot-7 can carry on from the same doorway. Every other clip frame is
a route frame, the ones between are used as the in-between frames.

Usage: python scripts/boardroom-tour.py --clip MP4 --work DIR   (before build-walkthrough.py)
"""
import argparse
from pathlib import Path

import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/walkthrough/boardroom"
parser = argparse.ArgumentParser()
parser.add_argument("--clip", required=True)
parser.add_argument("--work", type=Path, required=True)
args = parser.parse_args()

video, clip = cv.VideoCapture(args.clip), []
while (read := video.read())[0]:
    clip.append(read[1])
assert len(clip) == 121, len(clip)

# The model shifts the light slightly; start from the walkthrough's own tone.
def wide(name):
    image = cv.imread(str(ROOT / "public/walkthrough" / name))
    tall = round(image.shape[0] * 1920 / image.shape[1])
    return cv.resize(image, (1920, tall), interpolation=cv.INTER_CUBIC)[(tall - 1080) // 2:][:1080]


door = wide("shot-6/96.webp")
tone = cv.GaussianBlur(door.astype(np.float32) - clip[0], (0, 0), 40)
clip = [np.clip(f + tone * max(0, 1 - n / 30), 0, 255).astype(np.uint8) for n, f in enumerate(clip)]

# shot-7 opens with a wooden door left of the black door post, where shot-6 has glass.
# While backing out, that strip alone fades to wood, the room eases into shot-7's exact
# position, and only the last few, now aligned, frames mix with shot-7's first.
DOOR, MIX = 26, 7
after = wide("shot-7/1.webp")
grid = np.stack(np.meshgrid(np.arange(1920, dtype=np.float32), np.arange(1080, dtype=np.float32)), -1)
sift = cv.SIFT_create(4000)


def drift(a, b):
    """Offset from each pixel of a to the same spot in b, as one rigid view change: lines stay straight."""
    (ka, da), (kb, db) = (sift.detectAndCompute(cv.cvtColor(x, cv.COLOR_BGR2GRAY), None) for x in (a, b))
    good = [m for m, other in cv.BFMatcher().knnMatch(da, db, k=2) if m.distance < .7 * other.distance]
    view, _ = cv.findHomography(np.float32([ka[m.queryIdx].pt for m in good]),
                                np.float32([kb[m.trainIdx].pt for m in good]), cv.USAC_MAGSAC, 4)
    return cv.perspectiveTransform(grid.reshape(-1, 1, 2), view).reshape(grid.shape).astype(np.float32) - grid


def shift(image, offset):
    at = grid + offset
    return cv.remap(image, at[..., 0], at[..., 1], cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE)


def ease(t):
    return t * t * (3 - 2 * t)


def post(image):
    """Column of the door post: the darkest narrow band near the left edge."""
    column = cv.cvtColor(image, cv.COLOR_BGR2GRAY)[200:450, :260].mean(0)
    return int(np.convolve(column, np.ones(15) / 15, "valid")[60:].argmin()) + 67


settle = drift(after, clip[0])
leaving = {}
wood = post(after)
for n in range(DOOR):
    t = ease(1 - n / DOOR)
    frame = shift(clip[n], settle * t)
    edge = post(frame)
    strip = np.clip((edge - 8 - grid[..., 0]) / 6, 0, 1)[..., None] * t
    frame = frame * (1 - strip) + shift(after, np.float32([wood - edge, 0])) * strip
    if n < MIX:
        u = ease(1 - n / MIX)
        frame = frame * (1 - u) + (shift(after, drift(frame.astype(np.uint8), after)) if n else after) * u
    leaving[n] = np.clip(frame, 0, 255).astype(np.uint8)

path = clip + [leaving.get(n, clip[n]) for n in range(119, -1, -1)]  # in, then back out
OUT.mkdir(exist_ok=True)
(args.work / "between").mkdir(parents=True, exist_ok=True)
for i in range(1, 121):
    cv.imwrite(str(OUT / f"{i}.webp"), path[2 * i], [cv.IMWRITE_WEBP_QUALITY, 92])
    before = "shot-6-96" if i == 1 else f"boardroom-{i - 1}"
    cv.imwrite(str(args.work / "between" / f"{before}.png"), path[2 * i - 1])
