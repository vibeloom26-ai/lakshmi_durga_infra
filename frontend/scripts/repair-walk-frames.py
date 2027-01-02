"""Replace damaged frames inside a residential clip with a 3D camera move between clean ones.

Generated clips sometimes smear a door frame, turn a door see-through or fade between two
views. Frames FIRST to LAST of CLIP are drawn again from the clean frame before them and the
clean frame after them, with the 3D move of scripts/bake-3d-moves.py: each picture's depth
carries near things past far things, so nothing shows double. Frame 0 is the clip's starting
picture and frame N + 1 its end picture.

Check the printed fit, then the preview: most matches should land within 5 px. Two views
that disagree about the building cannot be joined this way; they need a new clip.
Run scripts/measure-walk-motion.py afterwards.

Needs what bake-3d-moves.py needs (opencv-python, numpy, pillow, onnxruntime and a Depth
Anything V2 small model, .onnx) plus torch and torchvision for the matches.
Usage: python scripts/repair-walk-frames.py CLIP FIRST LAST --depth MODEL.onnx --cache DIR
       [--sheet FILE.jpg]   (--sheet: a preview only, nothing is replaced)
"""
import argparse
import importlib.util
import json
import shutil
from pathlib import Path
from types import SimpleNamespace

import cv2 as cv
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public/walkthrough/residential"
LIST = ROOT / "src/lib/residential-clips.json"

spec = importlib.util.spec_from_file_location("bake", Path(__file__).with_name("bake-3d-moves.py"))
bake = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bake)
W, H = bake.W, bake.H


def frame(clip, k):
    """The picture at step k of a clip: its starting picture, a frame, or its end picture."""
    if k == 0:
        return MEDIA / f"{clip['from']}.webp"
    if k == clip["frames"] + 1:
        return MEDIA / f"{clip['to']}.webp"
    return MEDIA / clip["name"] / f"{k}.webp"


def placement(a, b):
    """Where picture b sits inside picture a: left, top and size, as fractions of a."""
    sift = cv.SIFT_create(4000)
    grey = [cv.cvtColor(cv.resize(p, (960, 540), interpolation=cv.INTER_AREA), cv.COLOR_BGR2GRAY) for p in (a, b)]
    (ka, da), (kb, db) = [sift.detectAndCompute(g, None) for g in grey]
    pairs = [m for m, n in cv.BFMatcher().knnMatch(db, da, k=2) if m.distance < 0.75 * n.distance]
    src = np.float32([kb[m.queryIdx].pt for m in pairs])
    dst = np.float32([ka[m.trainIdx].pt for m in pairs])
    # Scale and shift only: a walking camera barely rolls.
    similar, kept = cv.estimateAffinePartial2D(src, dst, method=cv.RANSAC, ransacReprojThreshold=4)
    size = float(np.hypot(similar[0, 0], similar[1, 0]))
    left, top = similar[0, 2] / 960, similar[1, 2] / 540
    print(f"placement: {int(kept.sum())} of {len(pairs)} matches, left {left:.3f} top {top:.3f} size {size:.3f}")
    return float(left), float(top), size


def matches(a, b, leg, path):
    """Dense matches both ways, measured as scripts/measure-walk-motion.py does.

    RAFT when torchvision works; otherwise OpenCV's DIS, which is enough once the two
    pictures are lined up, because what is left to measure is mostly depth.
    """
    left, top, size = leg
    small = [cv.resize(p, (W, H), interpolation=cv.INTER_AREA) for p in (a, b)]
    X, Y = np.meshgrid((np.arange(W) + 0.5) / W, (np.arange(H) + 0.5) / H)
    x, y = left + X * size, top + Y * size
    window = cv.remap(small[0], (x * W - 0.5).astype(np.float32), (y * H - 0.5).astype(np.float32),
                      cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    try:
        import torch
        from torchvision.models.optical_flow import Raft_Large_Weights, raft_large
    except (ImportError, RuntimeError) as problem:
        print(f"RAFT unavailable ({problem}); matching with DIS")
        flow = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
        flow.setFinestScale(0)
        grey = [cv.cvtColor(p, cv.COLOR_BGR2GRAY) for p in (window, small[1])]
        np.save(path, np.stack([flow.calc(grey[0], grey[1], None), flow.calc(grey[1], grey[0], None)]))
        return
    tensor = lambda image: torch.from_numpy(image[..., ::-1].copy()).permute(2, 0, 1)[None].float() / 127.5 - 1
    net = raft_large(weights=Raft_Large_Weights.C_T_SKHT_V2).eval()
    with torch.inference_mode():
        pair = net(torch.cat([tensor(window), tensor(small[1])]), torch.cat([tensor(small[1]), tensor(window)]),
                   num_flow_updates=12)[-1]
    np.save(path, pair.permute(0, 2, 3, 1).numpy())


def main():
    options = argparse.ArgumentParser()
    options.add_argument("clip")
    options.add_argument("first", type=int)
    options.add_argument("last", type=int)
    options.add_argument("--depth", type=Path, required=True)
    options.add_argument("--cache", type=Path, required=True)
    options.add_argument("--sheet", type=Path)
    given = options.parse_args()
    clip = next(c for c in json.loads(LIST.read_text()) if c["name"] == given.clip)
    assert 1 <= given.first <= given.last <= clip["frames"], "frames must lie inside the clip"
    start, end = given.first - 1, given.last + 1

    # The move code reads pictures by name from one folder; give it the two ends.
    work = given.cache / f"{clip['name']}-{start}-{end}"
    work.mkdir(parents=True, exist_ok=True)
    names = [f"{clip['name']}-{k}" for k in (start, end)]
    pictures = []
    for name, k in zip(names, (start, end)):
        image = cv.imread(str(frame(clip, k)))
        cv.imwrite(str(work / f"{name}.webp"), image, [cv.IMWRITE_WEBP_QUALITY, 101])
        pictures.append(image)
    bake.MEDIA = work
    leg = placement(*pictures)
    kept = work / f"{names[0]}--{names[1]}.npy"
    if not kept.exists():
        matches(*pictures, leg, kept)
    move = bake.Move(names[0], names[1], leg, SimpleNamespace(matches=work, depth=given.depth))
    pace = move.pace()
    count = given.last - given.first + 1
    size = (480, 270) if given.sheet else (1600, 900)
    move.load(size)
    tiles = []
    for n in range(1, count + 1):
        t = float(np.interp(n / (count + 1) * pace[-1], pace, np.linspace(0, 1, 41)))
        image = move.draw(t)
        if given.sheet:
            tiles.append(np.clip(image, 0, 255).astype(np.uint8))
            continue
        image = image + 0.3 * (image - bake.smooth(image, 1.4))
        target = MEDIA / clip["name"] / f"{given.first + n - 1}.webp"
        shutil.copy(target, work / f"original-{target.name}")
        Image.fromarray(np.clip(image[..., ::-1], 0, 255).round().astype(np.uint8)).save(target, quality=82, method=4)
        print("replaced", target.relative_to(ROOT))
    if given.sheet:
        ends = [cv.resize(p, size, interpolation=cv.INTER_AREA) for p in pictures]
        tiles = [ends[0], *tiles, ends[1]]
        tiles += [tiles[0] * 0] * (-len(tiles) % 4)
        cv.imwrite(str(given.sheet), np.vstack([np.hstack(tiles[i:i + 4]) for i in range(0, len(tiles), 4)]))


if __name__ == "__main__":
    main()
