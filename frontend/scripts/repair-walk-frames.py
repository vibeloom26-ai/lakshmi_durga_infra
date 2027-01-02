"""Draw residential walk frames as a 3D camera move between two clean pictures.

Generated clips sometimes smear a door frame, turn a door see-through or fade between two
views, and some pictures have no clip joining them at all. This draws the frames between
two pictures with the 3D move of scripts/bake-3d-moves.py: each picture's depth carries
near things past far things, so nothing shows double.

  repair CLIP FIRST LAST   frames FIRST to LAST of CLIP, from the frames either side
                           (frame 0 is the clip's starting picture, N + 1 its end picture)
  join FOLDER FROM TO N    N new frames FOLDER/START.webp onwards, from picture FROM to
                           picture TO, both named as in the media folder, for example
                           "street-walk/36" or "04c-clear-courtyard" [--start 1]
                           [--place LEFT,TOP,SIZE where TO sits in FROM, if matching fails]
                           [--mix START,LENGTH of the join, default 0.2,0.6]

Check the printed fit, then the preview: most matches should land within 5 px. Two views
that disagree about the building cannot be joined this way; they need a new clip.
Run scripts/measure-walk-motion.py afterwards.

Needs what bake-3d-moves.py needs (opencv-python, numpy, pillow, onnxruntime and a Depth
Anything V2 small model, .onnx); torch and torchvision for the finest matches, if present.
Usage: python scripts/repair-walk-frames.py repair|join ... --depth MODEL.onnx --cache DIR
       [--sheet FILE.jpg]   (--sheet: a preview only, nothing is written to the site)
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
    # A broken install fails with RuntimeError the first time and AttributeError after.
    except (ImportError, RuntimeError, AttributeError) as problem:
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


def bridge(first, second, count, cache, depth, size=(1600, 900), place=None, mix=(0.2, 0.6)):
    """count frames of a 3D move from picture file first to picture file second.

    mix: where the two pictures are joined, start and length as shares of the move; a
    shorter join shows what the two disagree on double for fewer frames.
    """
    # The move code reads pictures by name from one folder; give it the two ends.
    work = cache / f"{first.parent.name}-{first.stem}--{second.parent.name}-{second.stem}"
    work.mkdir(parents=True, exist_ok=True)
    names, pictures = ["start", "end"], []
    for name, path in zip(names, (first, second)):
        image = cv.imread(str(path))
        cv.imwrite(str(work / f"{name}.webp"), image, [cv.IMWRITE_WEBP_QUALITY, 101])
        pictures.append(image)
    bake.MEDIA = work
    # Where the second picture sits in the first, measured unless given.
    leg = place or placement(*pictures)
    kept = work / f"start--end-{leg[0]:.3f}-{leg[1]:.3f}-{leg[2]:.3f}.npy"
    if not kept.exists():
        matches(*pictures, leg, kept)
    if kept.name != "start--end.npy":
        shutil.copy(kept, work / "start--end.npy")
    move = bake.Move(*names, leg, SimpleNamespace(matches=work, depth=depth))
    pace = move.pace()
    move.load(size)
    frames = []
    for n in range(1, count + 1):
        t = float(np.interp(n / (count + 1) * pace[-1], pace, np.linspace(0, 1, 41)))
        frames.append(move.draw(t, mix))
    return frames, pictures


def save(image, target):
    image = image + 0.3 * (image - bake.smooth(image, 1.4))
    target.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.clip(image[..., ::-1], 0, 255).round().astype(np.uint8)).save(target, quality=82, method=4)
    print("wrote", target.relative_to(ROOT))


def sheet(path, pictures, frames):
    small = lambda p: cv.resize(np.clip(p, 0, 255).astype(np.uint8), (480, 270), interpolation=cv.INTER_AREA)
    tiles = [small(pictures[0]), *map(small, frames), small(pictures[1])]
    tiles += [tiles[0] * 0] * (-len(tiles) % 4)
    cv.imwrite(str(path), np.vstack([np.hstack(tiles[i:i + 4]) for i in range(0, len(tiles), 4)]))


def main():
    options = argparse.ArgumentParser()
    commands = options.add_subparsers(dest="command", required=True)
    repair = commands.add_parser("repair")
    repair.add_argument("clip")
    repair.add_argument("first", type=int)
    repair.add_argument("last", type=int)
    join = commands.add_parser("join")
    join.add_argument("folder")
    join.add_argument("start_picture")
    join.add_argument("end_picture")
    join.add_argument("count", type=int)
    join.add_argument("--start", type=int, default=1)
    join.add_argument("--place", help="left,top,size of TO inside FROM, where matching fails")
    join.add_argument("--mix", default="0.2,0.6", help="start,length of the join between the two pictures")
    for command in (repair, join):
        command.add_argument("--depth", type=Path, required=True)
        command.add_argument("--cache", type=Path, required=True)
        command.add_argument("--sheet", type=Path)
    given = options.parse_args()
    size = (480, 270) if given.sheet else (1600, 900)

    if given.command == "repair":
        clip = next(c for c in json.loads(LIST.read_text()) if c["name"] == given.clip)
        assert 1 <= given.first <= given.last <= clip["frames"], "frames must lie inside the clip"
        ends = frame(clip, given.first - 1), frame(clip, given.last + 1)
        count = given.last - given.first + 1
        targets = [MEDIA / clip["name"] / f"{k}.webp" for k in range(given.first, given.last + 1)]
    else:
        ends = MEDIA / f"{given.start_picture}.webp", MEDIA / f"{given.end_picture}.webp"
        count = given.count
        targets = [MEDIA / given.folder / f"{k}.webp" for k in range(given.start, given.start + count)]
    place = tuple(map(float, given.place.split(","))) if getattr(given, "place", None) else None
    mix = tuple(map(float, getattr(given, "mix", "0.2,0.6").split(",")))
    frames, pictures = bridge(*ends, count, given.cache, given.depth, size, place, mix)
    if given.sheet:
        return sheet(given.sheet, pictures, frames)
    for image, target in zip(frames, targets):
        if target.exists():
            shutil.copy(target, given.cache / f"replaced-{target.parent.name}-{target.name}")
        save(image, target)


if __name__ == "__main__":
    main()
