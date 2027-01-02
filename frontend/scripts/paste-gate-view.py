"""Put the gate picture's view through the opening into the street video's gate, frame
by frame, so the camera walks up to the same courtyard it will go through.

    python scripts/paste-gate-view.py public/walkthrough/residential OUT 0 0 [write]

shows the courtyard through the gate in frames 36 back to 1 and in the first picture,
01-exterior, and saves previews in OUT; with "write" it also replaces them. FIRST FULL other
than 0 0 fade it in from frame FIRST until it is fully in at FULL instead, and leave the
first picture alone. Start from the original video frames (git), then redo the move into
the gate:

    python scripts/repair-walk-frames.py join street-walk street-walk/36 04-front-gate 14 \
        --start 37 --place 0.170,0.372,0.4375
"""
import sys
from pathlib import Path

import cv2 as cv
import numpy as np

media, out = Path(sys.argv[1]), Path(sys.argv[2])
first, full = int(sys.argv[3]), int(sys.argv[4])  # fade in from FIRST, fully in by FULL
write = len(sys.argv) > 5 and sys.argv[5] == "write"
LEFT, TOP, SIZE = 0.170, 0.372, 0.4375  # where 04-front-gate sits in frame 36, from lamps and light strips
read = lambda name: cv.imread(str(media / f"{name}.webp"))
gate = read("04-front-gate")
H, W = gate.shape[:2]
place = np.array([[SIZE, 0, LEFT * W], [0, SIZE, TOP * H], [0, 0, 1]])

# Only the view through the opening: between the doors, under the gate's ceiling, in
# frame 36's geometry; the floor just inside the gate stays the video's. The doors stand
# off the gate's plane, so their edges move as the camera walks past.
ramp = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)

# The doors' inner edges in frame 36's geometry, (left, right) at heights 0.60 and 0.80,
# marked by eye on a few frames (frame 0 is 01-exterior) and interpolated between.
DOORS = {
    36: ((0.319, 0.439), (0.319, 0.439)),
    30: ((0.315, 0.426), (0.317, 0.426)),
    24: ((0.311, 0.412), (0.311, 0.418)),
    18: ((0.311, 0.403), (0.312, 0.417)),
    12: ((0.304, 0.398), (0.320, 0.417)),
    6: ((0.310, 0.383), (0.325, 0.401)),
    1: ((0.316, 0.390), (0.322, 0.408)),
    0: ((0.311, 0.384), (0.323, 0.403)),
}


def door_edges(k):
    marks = sorted(DOORS)
    low = max(m for m in marks if m <= k)
    high = min(m for m in marks if m >= k)
    t = 0 if high == low else (k - low) / (high - low)
    return np.array(DOORS[low]) * (1 - t) + np.array(DOORS[high]) * t


def opening(edges):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    x, y = xx / W, yy / H
    (l0, r0), (l1, r1) = edges
    along = (y - 0.60) / 0.20
    left, right = l0 + (l1 - l0) * along, r0 + (r1 - r0) * along
    side = 6 / W  # keep clear of the doors' own edges
    return (ramp(x, left + side, left + 2 * side) * (1 - ramp(x, right - 2 * side, right - side))
            * ramp(y, 0.594, 0.604) * (1 - ramp(y, 0.845, 0.875))).astype(np.float32)

sift = cv.SIFT_create(4000)
home = read("street-walk/36")
area = np.zeros(home.shape[:2], np.uint8)
area[int(0.30 * H) :, int(0.05 * W) : int(0.75 * W)] = 255  # the gate and the wall around it
kh, dh = sift.detectAndCompute(cv.cvtColor(home, cv.COLOR_BGR2GRAY), area)
matcher = cv.BFMatcher()

# Colour: compare the same stone pillars and ceiling in both pictures.
warped = cv.warpPerspective(gate, place, (W, H)).astype(np.float32)
same = np.zeros((H, W), bool)
for u0, v0, u1, v1 in ((0.01, 0.25, 0.10, 0.9), (0.87, 0.3, 0.92, 0.9), (0.2, 0.31, 0.75, 0.38)):
    x0, x1 = int((LEFT + u0 * SIZE) * W), int((LEFT + u1 * SIZE) * W)
    y0, y1 = int((TOP + v0 * SIZE) * H), int((TOP + v1 * SIZE) * H)
    same[y0:y1, x0:x1] = True
gain = np.clip(np.median(home[same].astype(np.float32) + 1, 0) / np.median(warped[same] + 1, 0), 0.8, 1.2)
print("colour gain", np.round(gain, 3))

step = np.eye(3)
previous, kp, dp = home, kh, dh
# From frame 36 back to the start; frame 0 is the first picture, just before the video.
for k in range(36, max(first, 1) - 1 if first else -1, -1):
    name = f"street-walk/{k}" if k else "01-exterior"
    frame = read(name)
    if k < 36:
        # Chain frame to frame: neighbours always match well.
        kf, df = sift.detectAndCompute(cv.cvtColor(frame, cv.COLOR_BGR2GRAY), None)
        pairs = [a for a, b in matcher.knnMatch(dp, df, k=2) if a.distance < 0.75 * b.distance]
        src = np.float32([kp[p.queryIdx].pt for p in pairs])
        dst = np.float32([kf[p.trainIdx].pt for p in pairs])
        h, inl = cv.findHomography(src, dst, cv.RANSAC, 3.0)
        step = h @ step
        # Keep only points of the gate area for the next step.
        inside = cv.perspectiveTransform(np.float32([[0.05 * W, 0.30 * H], [0.75 * W, H]])[None], step)[0]
        a = np.zeros(frame.shape[:2], np.uint8)
        x0, y0 = np.clip(inside[0], 0, [W, H]).astype(int)
        x1, y1 = np.clip(inside[1], 0, [W, H]).astype(int)
        a[y0:y1, x0:x1] = 255
        kp, dp = sift.detectAndCompute(cv.cvtColor(frame, cv.COLOR_BGR2GRAY), a)
    share = np.clip((k - first) / max(1, full - first), 0, 1) if full else 1.0
    share = share * share * (3 - 2 * share)
    M = step @ place
    # The gate picture stops at 0.81 in frame 36, above the video's planter kerb: carry its
    # floor on down to the threshold, its last rows repeated and smoothed sideways into
    # plain polished floor.
    source = np.clip(gate * gain, 0, 255).astype(np.uint8)
    paste = cv.warpPerspective(source, M, (W, H), flags=cv.INTER_LANCZOS4, borderMode=cv.BORDER_REPLICATE)
    beyond = 1 - cv.warpPerspective(np.ones((H, W), np.float32), M, (W, H))
    beyond = cv.GaussianBlur(beyond, (0, 0), 4)[..., None]
    smooth = cv.GaussianBlur(paste, (0, 0), sigmaX=18, sigmaY=3)
    paste = (paste * (1 - beyond) + smooth * beyond).astype(np.float32)
    edges = door_edges(k)
    alpha = cv.warpPerspective(opening(edges), step, (W, H))[..., None] * share
    result = (frame * (1 - alpha) + paste * alpha).round().astype(np.uint8)
    print(f"{name}: doors end at", " ".join(f"{l:.3f}-{r:.3f}" for l, r in edges), flush=True)
    cv.imwrite(str(out / f"{k}.png"), result)
    if write:
        cv.imwrite(str(media / f"{name}.webp"), result, [cv.IMWRITE_WEBP_QUALITY, 82 if k else 85])
