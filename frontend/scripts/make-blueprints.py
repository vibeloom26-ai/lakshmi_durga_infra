"""Trace straight architectural lines from each project photo for the blueprint reveal.

Usage: python scripts/make-blueprints.py [slug ...]
Writes public/images/blueprints/<slug>.json: {"w", "h", "paths": [svg path data, ...]}.
The site photos live in Cloudinary: to re-run, first download the client photos into
public/images/clients/ (git-tracked photos are no longer kept there), then delete them.
"""
import json, math, sys
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public/images/clients"
OUT = ROOT / "public/images/blueprints"
OUT.mkdir(parents=True, exist_ok=True)
WIDTH = 640
MAX_SEGMENTS = 420
GROUPS = 4

def trace(path: Path):
    image = cv2.imread(str(path))
    h, w = image.shape[:2]
    image = cv2.resize(image, (WIDTH, round(h * WIDTH / w)), interpolation=cv2.INTER_CUBIC)
    h, w = image.shape[:2]
    # Work at double size so short, faint edges survive, then scale the lines back.
    big = cv2.resize(image, (w * 2, h * 2), interpolation=cv2.INTER_CUBIC)
    gray = cv2.cvtColor(big, cv2.COLOR_BGR2GRAY)
    gray = cv2.bilateralFilter(gray, 9, 30, 9)
    median = float(np.median(gray))
    edges = cv2.Canny(gray, max(8, 0.4 * median), min(255, 1.0 * median + 20))
    lines = cv2.HoughLinesP(edges, 1, math.pi / 720, threshold=40, minLineLength=w * 0.06, maxLineGap=14)
    segments = [] if lines is None else [tuple(round(v / 2) for v in l[0]) for l in lines]
    # Drop near-duplicates (the two sides of one edge).
    kept = []
    for s in sorted(segments, key=lambda s: -math.hypot(s[2] - s[0], s[3] - s[1])):
        if not any(abs(s[0]-k[0]) + abs(s[1]-k[1]) + abs(s[2]-k[2]) + abs(s[3]-k[3]) < 10 for k in kept):
            kept.append(s)
    segments = kept
    segments.sort(key=lambda s: -math.hypot(s[2] - s[0], s[3] - s[1]))
    segments = segments[:MAX_SEGMENTS]
    # Long lines draw first, details after.
    groups = [[] for _ in range(GROUPS)]
    for i, s in enumerate(segments):
        groups[min(GROUPS - 1, i * GROUPS // max(1, len(segments)))].append(s)
    paths = ["".join(f"M{x1} {y1}L{x2} {y2}" for x1, y1, x2, y2 in g) for g in groups if g]
    return {"w": w, "h": h, "paths": paths}, image, segments

def main(slugs):
    files = [SRC / f"{s}.jpg" for s in slugs] if slugs else sorted(SRC.glob("*.jpg"))
    for f in files:
        data, image, segments = trace(f)
        (OUT / f"{f.stem}.json").write_text(json.dumps(data, separators=(",", ":")))
        print(f.stem, len(segments), "lines", sum(len(p) for p in data["paths"]), "bytes")

if __name__ == "__main__":
    main(sys.argv[1:])
