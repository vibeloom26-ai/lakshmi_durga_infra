"""Score how sharp every walkthrough frame is.

Fast camera moves carry motion blur; the hero uses these scores to stop on a
sharp frame. Rerun after replacing any footage.
"""
import json
from pathlib import Path

import cv2 as cv

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public/walkthrough"
ROUTE = [("repair", 0, 288), ("shot-3", 1, 68), ("shot-4", 1, 96), ("shot-5", 1, 96), ("shot-6", 1, 96),
         ("boardroom", 1, 120), ("shot-7", 1, 96), ("shot-8", 1, 96)]


def sharpness(path):
    image = cv.resize(cv.imread(str(path), cv.IMREAD_GRAYSCALE), (864, 486), interpolation=cv.INTER_AREA)
    return cv.Laplacian(image, cv.CV_64F).var()


scores = [sharpness(MEDIA / folder / f"{i}.webp") for folder, a, b in ROUTE for i in range(a, b + 1)]
(ROOT / "src/lib/commercial-sharpness.json").write_text(
    json.dumps([round(score) for score in scores]) + "\n", encoding="utf-8")
