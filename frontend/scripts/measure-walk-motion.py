"""Measure how each detail moves between neighbouring residential pictures.

The walk engine (src/components/site/photo-walk.tsx) uses this to slide details from
one picture into the next instead of fading. Run it again whenever a picture or a
leg in src/lib/residential-route.ts changes.

Needs opencv-python, numpy, torch and torchvision (CPU is fine, about a minute).
Usage: python scripts/measure-walk-motion.py [--sheet DIR]
"""
import argparse
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public/walkthrough/residential"
W, H = 480, 272  # measured at; the matcher needs multiples of 8
GRID = (96, 54)  # stored at
# The most a detail may shift relative to its neighbour, per pixel between them: strict
# unless the two pictures agree almost everywhere.
BEND = ([0.62, 0.72], [0.22, 0.6])
X, Y = np.meshgrid((np.arange(W, dtype=np.float32) + 0.5) / W, (np.arange(H, dtype=np.float32) + 0.5) / H)


def route():
    text = (ROOT / "src/lib/residential-route.ts").read_text(encoding="utf8")
    names = re.findall(r'scene\("([^"]+)"', text)
    number = r"(-?[\d.]+)"
    legs = [
        tuple(map(float, m[:3])) if m[0] else None  # None: the lift doors or a plain turn, nothing travels
        for m in re.findall(rf"^  (?:leg\({number}, {number}, {number}|\{{ next)", text[text.index("residentialLegs"):], re.M)
    ]
    assert len(legs) == len(names) - 1
    return names, legs


def journey(names, legs):
    """Pictures and legs in walking order with the filmed clips put in, like withClips()."""
    clips = {clip["from"]: clip for clip in json.loads((ROOT / "src/lib/residential-clips.json").read_text())}
    order, moves, i = [names[0]], [], 0
    while i < len(legs):
        clip = clips.get(names[i])
        if clip:
            order += [f"{clip['name']}/{k}" for k in range(1, clip["frames"] + 1)]
            moves += [None if k == clip.get("turnAfter") else "film" for k in range(clip["frames"] + 1)]
            i = names.index(clip["to"])
        else:
            moves.append(legs[i])
            i += 1
        order.append(names[i])
    return order, moves


def film_shift(a, b):
    """Neighbouring film frames are close, so a light matcher is enough."""
    flow = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    flow.setFinestScale(0)
    a, b = cv.cvtColor(a, cv.COLOR_BGR2GRAY), cv.cvtColor(b, cv.COLOR_BGR2GRAY)
    there, back = flow.calc(a, b, None), flow.calc(b, a, None)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    home = cv.remap(back, xx + there[..., 0], yy + there[..., 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    trust = np.exp(-((np.linalg.norm(there + home, axis=2) / 3) ** 2)) + 1e-3
    smooth = lambda image, sigma: cv.GaussianBlur(image, (0, 0), sigma)
    near, wide = [smooth(there * trust[..., None], s) / smooth(trust, s)[..., None] for s in (4, 16)]
    sure = np.clip(smooth(trust, 4) * 1.5, 0, 1)
    # Repeating details such as stair treads are easily mistaken for each other.
    steep = cv.dilate(steepness(near), np.ones((3, 3)), iterations=6)
    sure = smooth(sure * np.clip((0.5 - steep) / 0.2, 0, 1), 6)[..., None]
    return gentle(smooth(near * sure + wide * (1 - sure), 3), 0.45)


def sample(image, x, y):
    return cv.remap(image, (x * W - 0.5).astype(np.float32), (y * H - 0.5).astype(np.float32),
                    cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)


def steepness(shift):
    slopes = [cv.Sobel(shift, cv.CV_32F, dx, dy, ksize=3, scale=1 / 8) for dx, dy in ((1, 0), (0, 1))]
    return np.sqrt(sum(slope**2 for slope in slopes).sum(2))


def gentle(out, bend):
    """Smooth wherever details would fold over each other or straight lines would ripple."""
    for step in range(24):
        steep = steepness(out)
        if steep.max() < bend:
            break
        sigma = 6 + step * 2
        fix = cv.dilate((steep > bend * 0.8).astype(np.float32), np.ones((3, 3)), iterations=sigma)
        fix = cv.GaussianBlur(fix, (0, 0), sigma)[..., None]
        out = out * (1 - fix) + cv.GaussianBlur(out, (0, 0), sigma) * fix
    return out


def settle(there, back, covered):
    """Keep motion that both directions agree on and let it carry smoothly over the rest."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    home = cv.remap(back, xx + there[..., 0], yy + there[..., 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    error = np.linalg.norm(there + home, axis=2)
    trust = np.exp(-((error / 3) ** 2)) * covered + 1e-6
    share = float((trust > 0.4).sum() / max(1, covered.sum()))
    if share < 0.13:
        return np.zeros_like(there), share  # nothing to go on: fade
    bend = float(np.interp(share, *BEND))
    # Broad movement first, then finer detail wherever it does not bend the picture so
    # sharply that straight lines wobble or details fold over each other.
    out = None
    for sigma in (90, 55, 34, 21, 13, 8, 5):
        weight = cv.GaussianBlur(trust, (0, 0), sigma)
        value = cv.GaussianBlur(there * trust[..., None], (0, 0), sigma) / np.maximum(weight, 1e-7)[..., None]
        if out is None:
            out = value
            continue
        steep = cv.dilate(steepness(value), np.ones((3, 3)), iterations=max(1, sigma // 2))
        use = np.clip((bend - steep) / (bend * 0.4), 0, 1) * np.clip(weight * 3, 0, 1)
        use = cv.GaussianBlur(use, (0, 0), sigma * 1.5)[..., None]
        out = out * (1 - use) + value * use
    # Where levels meet, or the broad movement itself is wrong, smooth until it is gentle.
    return cv.GaussianBlur(gentle(out, bend), (0, 0), 3), share


def view(a, b, leg, shift, t):
    """The same drawing the browser does, for checking."""
    left, top, size = leg
    zoom = size**t
    along = t if abs(1 - size) < 1e-3 else (1 - zoom) / (1 - size)
    mx, my = (left * along + X * zoom - left) / size, (top * along + Y * zoom - top) / size
    x, y = mx, my
    for _ in range(4):
        s = sample(shift, x, y)
        x, y = mx - t * s[..., 0], my - t * s[..., 1]
    s = sample(shift, x, y)
    bx, by, ax, ay = x + s[..., 0], y + s[..., 1], left + x * size, top + y * size
    edge = lambda q: np.clip(q / 0.03, 0, 1) * np.clip((1 - q) / 0.03, 0, 1)
    in_a, in_b = edge(ax) * edge(ay), edge(bx) * edge(by)
    turn = np.clip((t - 0.3) / 0.4, 0, 1)
    turn = turn * turn * (3 - 2 * turn)
    wa = (1 - turn) * (in_a + 1e-4) + (1 - in_b) * in_a * turn
    wb = turn * (in_b + 1e-4) + (1 - in_a) * in_b * (1 - turn)
    mix = sample(a, ax, ay) * wa[..., None] + sample(b, bx, by).astype(np.float32) * wb[..., None]
    return (mix / (wa + wb)[..., None]).astype(np.uint8)


def main():
    options = argparse.ArgumentParser()
    options.add_argument("--sheet", type=Path, help="also save before/after pictures here")
    options.add_argument("--cache", type=Path, help="keep raw matches here, to retune settle() quickly")
    options.add_argument("--share", default="0/1", help="only fill the cache for every n-th leg, e.g. 0/2 and 1/2")
    given = options.parse_args()
    sheet, cache = given.sheet, given.cache
    turn, turns = map(int, given.share.split("/"))
    names, legs = journey(*route())
    workers = ThreadPoolExecutor(6)
    pictures = list(workers.map(
        lambda name: cv.resize(cv.imread(str(MEDIA / f"{name}.webp")), (W, H), interpolation=cv.INTER_AREA), names))
    films = {} if turns > 1 else {
        i: workers.submit(film_shift, pictures[i], pictures[i + 1]) for i, leg in enumerate(legs) if leg == "film"}
    net = None
    tensor = lambda image: torch.from_numpy(image[..., ::-1].copy()).permute(2, 0, 1)[None].float() / 127.5 - 1
    stored, rows = [], []
    for i, leg in enumerate(legs):
        if leg is None:
            stored.append(np.zeros((GRID[1], GRID[0], 2), np.int16))
            continue
        if leg == "film":
            if turns == 1:
                shift = films[i].result()
                small = cv.resize((shift / (W, H)).astype(np.float32), GRID, interpolation=cv.INTER_AREA)
                stored.append(np.clip(np.round(small * 65536), -32767, 32767).astype("<i2"))
            continue
        left, top, size = leg
        x, y = left + X * size, top + Y * size
        covered = ((x > 0) & (x < 1) & (y > 0) & (y < 1)).astype(np.float32)
        a, b = sample(pictures[i], x, y), pictures[i + 1]
        if turns > 1 and i % turns != turn:
            continue
        kept = cache / f"{names[i]}--{names[i + 1]}.npy" if cache else None
        if kept and kept.exists():
            there, back = np.load(kept)
        else:
            # Only needed for pictures without a clip between them.
            import torch
            from torchvision.models.optical_flow import Raft_Large_Weights, raft_large
            net = net or raft_large(weights=Raft_Large_Weights.C_T_SKHT_V2).eval()
            with torch.inference_mode():
                pair = net(torch.cat([tensor(a), tensor(b)]), torch.cat([tensor(b), tensor(a)]), num_flow_updates=10)[-1]
            there, back = pair.permute(0, 2, 3, 1).numpy()
            if kept:
                np.save(kept, np.stack([there, back]))
        shift, share = settle(there.copy(), back.copy(), covered)
        shift = (shift / (W, H)).astype(np.float32)
        small = cv.resize(shift, GRID, interpolation=cv.INTER_AREA)
        stored.append(np.clip(np.round(small * 65536), -32767, 32767).astype("<i2"))
        print(f"{names[i]} -> {names[i + 1]}: {share:.0%} agree, moves up to {np.abs(small).max():.2f}", flush=True)
        if sheet:
            row = [view(pictures[i], b, leg, s, t) for s, t in [(shift * 0, 0.5), (shift, 0.35), (shift, 0.5), (shift, 0.65)]]
            row = [cv.resize(p, (480, 270), interpolation=cv.INTER_AREA) for p in row]
            cv.putText(row[0], f"{i + 1}-{i + 2} fade", (5, 24), 0, 0.8, (0, 0, 255), 2)
            rows.append(np.hstack(row))
    if turns > 1:
        return
    (MEDIA / "motion.bin").write_bytes(np.stack(stored).tobytes())
    for part in range(0, len(rows), 10) if sheet else ():
        cv.imwrite(str(sheet / f"motion-{part // 10}.jpg"), np.vstack(rows[part:part + 10]))


if __name__ == "__main__":
    main()
