"""Removes one-frame ghosts from the optical-flow in-between frames.

Where flow fails (repeating slats, thin edges, the chair and monitor), an in-between
frame can show a smudge or blob that is in neither real frame beside it, so it flickers
for one frame while scrolling.

1. Find them: each real neighbour is moved onto the in-between frame; where the two
   agree with each other but the in-between frame does not, there is a ghost.
2. Patch each one from a real neighbour, lined up on the clean picture around the
   patch. One sharp source is used, not an average, so slats never beat into a pattern.
"""
import cv2 as cv
import numpy as np

WIDTH = 960  # detection runs at this width


def _onto(target, image):
    h, w = target.shape
    flow = cv.calcOpticalFlowFarneback(target, image, None, .5, 4, 25, 3, 7, 1.5, 0)
    x, y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return cv.remap(image, x + flow[..., 0], y + flow[..., 1], cv.INTER_LINEAR,
                    borderMode=cv.BORDER_REPLICATE).astype(np.float32)


def ghosts(picture, before, after):
    """Ghost mask at WIDTH, 0 or 1."""
    small = WIDTH / picture.shape[1]

    def grey(image):
        return cv.resize(cv.cvtColor(image, cv.COLOR_BGR2GRAY), None, fx=small, fy=small,
                         interpolation=cv.INTER_AREA)

    shown, a, b = grey(picture), grey(before), grey(after)
    first, second = _onto(shown, a), _onto(shown, b)
    agree = np.abs(first - second) < 10
    odd = np.where(agree, np.abs(shown - (first + second) / 2), 0)
    odd = cv.blur(odd, (7, 7))
    mask = (odd > 13).astype(np.uint8)
    mask = cv.morphologyEx(mask, cv.MORPH_OPEN, np.ones((3, 3), np.uint8))
    count, labels, stats, _ = cv.connectedComponentsWithStats(mask)
    keep = np.zeros_like(mask)
    for i in range(1, count):
        if stats[i, cv.CC_STAT_AREA] >= 12:
            keep[labels == i] = 1
    return cv.dilate(keep, cv.getStructuringElement(cv.MORPH_ELLIPSE, (11, 11)))


def _patch(picture, source, box, hole):
    """`source` in `box`, shifted to line up with `picture` around the hole."""
    x0, y0, x1, y1 = box
    a = cv.cvtColor(picture[y0:y1, x0:x1], cv.COLOR_BGR2GRAY).astype(np.float32)
    b = cv.cvtColor(source[y0:y1, x0:x1], cv.COLOR_BGR2GRAY).astype(np.float32)
    around = (1 - hole).astype(np.uint8)
    warp = np.eye(2, 3, dtype=np.float32)
    try:
        score, warp = cv.findTransformECC(a, b, warp, cv.MOTION_TRANSLATION,
                                          (cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT, 100, 1e-5),
                                          around, 3)
    except cv.error:
        score = 0
    moved = cv.warpAffine(source, warp, (source.shape[1], source.shape[0]),
                          flags=cv.INTER_CUBIC | cv.WARP_INVERSE_MAP, borderMode=cv.BORDER_REPLICATE)
    return moved[y0:y1, x0:x1].astype(np.float32), score


def clean_between(picture, before, after, report=False):
    h, w = picture.shape[:2]
    mask = ghosts(picture, before, after)
    big = cv.resize(mask.astype(np.float32), (w, h), interpolation=cv.INTER_LINEAR)
    out = picture.astype(np.float32)
    # Nearby ghosts are patched as one, so they share one shift and leave no seams.
    groups = cv.dilate(mask, cv.getStructuringElement(cv.MORPH_ELLIPSE, (41, 41)))
    count, labels, stats, _ = cv.connectedComponentsWithStats(groups)
    scale = w / mask.shape[1]
    pad = int(32 * scale)
    repaired = 0
    for i in range(1, count):
        x, y, bw, bh = stats[i, :4]
        box = (max(0, int(x * scale) - pad), max(0, int(y * scale) - pad),
               min(w, int((x + bw) * scale) + pad), min(h, int((y + bh) * scale) + pad))
        x0, y0, x1, y1 = box
        group = cv.resize((labels == i).astype(np.float32), (w, h), interpolation=cv.INTER_NEAREST)[y0:y1, x0:x1]
        hole = ((big[y0:y1, x0:x1] > .05) * group).astype(np.float32)
        candidates = [_patch(picture, source, box, hole) for source in (before, after)]
        patch, score = max(candidates, key=lambda c: c[1])
        if score < .5:
            continue  # could not line it up; leave the frame as it was
        grown = cv.dilate(hole, cv.getStructuringElement(cv.MORPH_ELLIPSE, (int(10 * scale) | 1,) * 2))
        feather = np.clip(cv.GaussianBlur(grown, (0, 0), 5 * scale) * 1.3, 0, 1)[..., None]
        out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - feather) + patch * feather
        repaired += int(hole.sum())
    out = np.clip(out, 0, 255).astype(np.uint8)
    return (out, repaired / (w * h)) if report else out
