"""Build the scroll walkthrough's video segments from the approved source frames.

1. The corridor's far-room swap is spread out (blend-far-room.py).
2. From frame 288 on, where the camera moves fast, optical flow adds one
   in-between frame per pair, giving 1625 frames for the 957-frame route.
   The boardroom move brings its own (boardroom-tour.py, run first).
3. Real-ESRGAN enlarges every frame; the result is mixed with a plain resize.
4. The company name goes on the reception wall (reception_sign.py), after one-frame
   ghosts are patched out of the in-between frames (ghost_repair.py).
5. Seekable H.264 segments are written for wide, mobile and upright screens,
   plus the scroll pacing used by cinematic-hero.tsx.

Usage: python scripts/build-walkthrough.py --work DIR --esrgan EXE
Each step skips work already present in DIR. Needs opencv-python, imageio-ffmpeg, pillow.
"""
import argparse
import json
import shutil
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2 as cv
import imageio_ffmpeg
import numpy as np

from ghost_repair import clean_between
from reception_sign import PLATE_FRAME, QUADS, add_sign, steady_wall

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public/walkthrough"
LIB = ROOT / "src/lib"
VERSION = "v8"
# Segments rebuilt since, under their own version so browsers fetch them again.
# v9: steady reception wall; v10: ghosts removed; v11: sign pinned to the wall (reception-sign.json)
REVISED = {192: "v11", 288: "v11", 384: "v11", 480: "v11", 576: "v10"}
GHOST_FREE = (288, 672)  # in-between frames here get ghost_repair (threshold, reception, corridor)
FPS, SEGMENT, FINE = 24, 96, 288
AI_WEIGHT = 0.75
ROUTE = [("repair", 0, 288), ("shot-3", 1, 68), ("shot-4", 1, 96), ("shot-5", 1, 96), ("shot-6", 1, 96),
         ("boardroom", 1, 120), ("shot-7", 1, 96), ("shot-8", 1, 96)]
SOURCES = [(folder, i) for folder, a, b in ROUTE for i in range(a, b + 1)]
LAST = len(SOURCES) - 1
COUNT = FINE + 2 * (LAST - FINE) + 1
RENDITIONS = {"desktop": (1920, 1080, 25), "mobile": (1280, 720, 27), "portrait": (1008, 1440, 26),
              "light": (960, 540, 32)}  # light: shown on slow lines until the sharp clip arrives
# Chapter frames, chapter times and portrait centres, as in cinematic-hero.tsx.
ENDS = [0, 192, 288, 356, 452, 548, 644, 764, 860, 956]
STOPS = [0, 8, 12, 16, 23, 30, 39, 49, 59, 68]
CENTRES = [(0, .5), (8, .5), (12, .5), (14.3, .3), (16, .287), (23, .49), (30, .54), (33, .5),
           (39, .52), (42, .42), (44, .34), (46.5, .62), (49, .52), (53, .5), (59, .51), (63, .5), (68, .54)]


def frame_of(media):
    return media if media <= FINE else FINE + (media - FINE) / 2


def between_name(k):
    folder, i = SOURCES[k]
    return f"{folder}-{i}.png"


def source(work, k):
    folder, i = SOURCES[k]
    blended = work / "blend" / f"{i}.png"
    return blended if folder == "shot-5" and blended.exists() else MEDIA / folder / f"{i}.webp"


def fit(image, width, height):
    # Fill the 16:9 frame by width and centre-crop.
    h, w = image.shape[:2]
    tall = round(h * width / w)
    image = cv.resize(image, (width, tall), interpolation=cv.INTER_AREA if w > width else cv.INTER_CUBIC)
    top = (tall - height) // 2
    return image[top:top + height]


def run(exe, *args):
    subprocess.run([str(exe), *map(str, args)], check=True, cwd=exe.parent,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def midpoint(a, b):
    """The picture halfway between two frames, from optical flow in both directions."""
    h, w = a.shape[:2]
    x, y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    ga, gb = cv.cvtColor(a, cv.COLOR_BGR2GRAY), cv.cvtColor(b, cv.COLOR_BGR2GRAY)
    dis = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(1)
    forward, backward = dis.calc(ga, gb, None), dis.calc(gb, ga, None)

    def pull(image, flow, sign):
        return cv.remap(image, x + sign * flow[..., 0], y + sign * flow[..., 1],
                        cv.INTER_LINEAR, borderMode=cv.BORDER_CONSTANT)  # nothing beyond the edge

    def halfway(flow):
        # Flow is measured at the starting frame; find it at the halfway position.
        middle = flow
        for _ in range(4):
            middle = cv.remap(flow, x - middle[..., 0] / 2, y - middle[..., 1] / 2,
                              cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        return middle

    def trust(flow, other):
        # Where going there and back does not return, the surface is hidden in one frame.
        back = cv.remap(other, x + flow[..., 0], y + flow[..., 1], cv.INTER_LINEAR,
                        borderMode=cv.BORDER_REPLICATE)
        return np.exp(-np.hypot(*np.moveaxis(flow + back, -1, 0)) / 3)

    fm, bm = halfway(forward), halfway(backward)
    from_a = cv.remap(a, x - fm[..., 0] / 2, y - fm[..., 1] / 2, cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE)
    from_b = cv.remap(b, x - bm[..., 0] / 2, y - bm[..., 1] / 2, cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE)
    wa = pull(trust(forward, backward), fm, -.5) + 1e-3
    wb = pull(trust(backward, forward), bm, -.5) + 1e-3
    # Mixing two resampled pictures looks soft, so use one wherever it can be trusted
    # and the other only for what the first cannot see.
    share = np.clip((wa - np.maximum(0, wb - .25)) * 4, 0, 1)
    share = cv.GaussianBlur(share.astype(np.float32), (0, 0), 1.5)[..., None]
    return np.clip(from_a * share + from_b * (1 - share), 0, 255).astype(np.uint8)


def between_one(job):
    work, k = job
    target = work / "between" / between_name(k)
    if target.exists():
        return
    a, b = cv.imread(str(source(work, k))), cv.imread(str(source(work, k + 1)))
    if a.shape != b.shape:  # the 1280x720 and 864x496 takes meet here
        b = fit(b, a.shape[1], a.shape[0])
    cv.imwrite(str(target), midpoint(a, b))


def between(work):
    (work / "between").mkdir(exist_ok=True)
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(between_one, [(work, k) for k in range(FINE, LAST)]))


def enlarge(work, esrgan):
    jobs = [("between", work / "between"), ("blend", work / "blend")]
    for name, given in jobs:
        sizes = {}
        for path in given.glob("*.png"):
            if path.name.startswith("boardroom-") or path.name == "shot-6-96.png":
                continue  # already 1080p
            sizes.setdefault(2 if cv.imread(str(path)).shape[0] >= 720 else 3, []).append(path)
        made = work / f"{name}-up"
        made.mkdir(exist_ok=True)
        for scale, paths in sizes.items():
            todo = [p for p in paths if not (made / p.name).exists()]
            if not todo:
                continue
            batch = work / f"batch-{name}-{scale}"
            shutil.rmtree(batch, ignore_errors=True)
            batch.mkdir()
            for path in todo:
                shutil.copy(path, batch / path.name)
            run(esrgan, "-i", batch, "-o", made, "-n", f"realesr-animevideov3-x{scale}", "-s", scale, "-f", "png")


def pan(frame):
    leg = next(i for i, end in enumerate(ENDS) if end >= frame)
    seconds = 0 if leg == 0 else (STOPS[leg - 1] + (STOPS[leg] - STOPS[leg - 1])
                                  * (frame - ENDS[leg - 1]) / (ENDS[leg] - ENDS[leg - 1]))
    after = next(i for i, (time, _) in enumerate(CENTRES) if time >= seconds)
    (start, x), (end, y) = CENTRES[max(0, after - 1)], CENTRES[after]
    t = 0 if end == start else (seconds - start) / (end - start)
    return x + (y - x) * t * t * (3 - 2 * t)


def wide(work, media):
    """The unretouched frame at 1920x1080."""
    k = int(frame_of(media))
    path = source(work, k) if frame_of(media) == k else work / "between" / between_name(k)
    return fit(cv.imread(str(path)), 1920, 1080)


def version(start):
    return REVISED.get(start, VERSION)


def compose(work, name, media):
    width, height = RENDITIONS[name][:2]
    image = blended(work, height, media)
    frame = frame_of(media)
    if frame != int(frame) and media - 1 in QUADS and media + 1 in QUADS:
        image = steady_wall(image, media, blended(work, height, media - 1), blended(work, height, media + 1))
    if frame != int(frame) and GHOST_FREE[0] <= media < GHOST_FREE[1]:
        image = clean_between(image, blended(work, height, media - 1), blended(work, height, media + 1))
    if media in QUADS:
        image = add_sign(image, media, wide(work, media), wide(work, PLATE_FRAME))
    full = image.shape[1]
    if width == full:
        return image
    left = min(full - width, max(0, round(pan(frame) * full - width / 2)))
    return image[:, left:left + width]


def blended(work, height, media):
    """The enlarged frame mixed with a plain resize, full 16:9 at this height."""
    frame = frame_of(media)
    k = int(frame)
    folder, i = SOURCES[k]
    if frame != k:
        plain, large = work / "between" / between_name(k), work / "between-up" / between_name(k)
    else:
        plain = source(work, k)
        large = work / "blend-up" / f"{i}.png" if plain.parent.name == "blend" else work / folder / f"{i}.png"
    if folder == "boardroom" or plain.name == "shot-6-96.png":
        large = plain  # generated at 1080p, nothing to enlarge
    plain, large = cv.imread(str(plain)), cv.imread(str(large))
    if plain is None or large is None:
        raise FileNotFoundError(f"frame {frame}")
    full = round(height * 16 / 9)
    return cv.addWeighted(fit(large, full, height), AI_WEIGHT, fit(plain, full, height), 1 - AI_WEIGHT, 0)


def encode(job):
    work, name, start, count = job
    width, height, crf = RENDITIONS[name]
    target = MEDIA / "video" / f"{name}-{start}-{version(start)}.mp4"
    if target.exists():
        return
    partial = work / target.name
    # Short GOPs without B-frames keep scroll seeking fast in both directions.
    encoder = subprocess.Popen([
        imageio_ffmpeg.get_ffmpeg_exe(), "-loglevel", "error", "-y", "-f", "rawvideo",
        "-pix_fmt", "bgr24", "-s", f"{width}x{height}", "-r", str(FPS), "-i", "-", "-an",
        "-c:v", "libx264", "-preset", "slow", "-tune", "film", "-crf", str(crf), "-threads", "4",
        "-g", "12", "-keyint_min", "7", "-sc_threshold", "0", "-bf", "0",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(partial),
    ], stdin=subprocess.PIPE)
    for media in range(start, start + count):
        encoder.stdin.write(compose(work, name, media).tobytes())
    encoder.stdin.close()
    if encoder.wait():
        raise RuntimeError("encode failed")
    shutil.move(partial, target)


def pacing():
    """Scroll share per frame: fast camera moves get more, so they play slower."""
    small = [cv.resize(cv.imread(str(MEDIA / folder / f"{i}.webp"), 0), (432, 243), interpolation=cv.INTER_AREA)
             for folder, i in SOURCES]
    speed = [0.0]
    for a, b in zip(small, small[1:]):
        flow = cv.calcOpticalFlowFarneback(a, b, None, .5, 4, 25, 3, 7, 1.5, 0)
        speed.append(float(np.percentile(np.hypot(flow[..., 0], flow[..., 1]), 90)) * 1920 / 432)
    weight = np.clip((np.array(speed[1:]) / 14) ** .7, .85, 2.4)
    pad = np.pad(weight, 30, mode="edge")
    kernel = np.exp(-.5 * (np.arange(-30, 31) / 10) ** 2)
    weight = np.convolve(pad, kernel / kernel.sum(), "valid")
    at = np.concatenate([[0], np.cumsum(weight)])
    (LIB / "commercial-pace.json").write_text(json.dumps(
        {"stretch": round(float(weight.sum()) / 836, 3), "at": [round(float(x), 5) for x in at / at[-1]]}) + "\n")
    print("scroll length x", round(float(weight.sum()) / 836, 2))


def main():
    parser = argparse.ArgumentParser()
    for name in ("--work", "--esrgan"):
        parser.add_argument(name, type=Path, required=True)
    args = parser.parse_args()
    if not (args.work / "blend").exists():
        subprocess.run([sys.executable, str(ROOT / "scripts/blend-far-room.py"), str(args.work / "blend")], check=True)
    for folder, *_ in ROUTE:  # enlarged originals
        made = args.work / folder
        if folder != "boardroom" and not made.exists():
            made.mkdir()
            scale = 2 if cv.imread(str(MEDIA / folder / "1.webp")).shape[0] >= 720 else 3
            run(args.esrgan, "-i", MEDIA / folder, "-o", made, "-n", f"realesr-animevideov3-x{scale}", "-s", scale, "-f", "png")
    between(args.work)
    print("in-between frames ready", flush=True)
    enlarge(args.work, args.esrgan)
    print("enlarged", flush=True)
    starts = range(0, COUNT, SEGMENT)
    with ProcessPoolExecutor(3) as pool:
        list(pool.map(encode, [(args.work, name, s, min(SEGMENT, COUNT - s)) for name in RENDITIONS for s in starts]))
    (LIB / "commercial-segments.json").write_text(json.dumps(
        [{"start": s, "count": min(SEGMENT, COUNT - s), "src": f"/walkthrough/video/desktop-{s}-{version(s)}.mp4"}
         for s in starts], indent=2) + "\n")
    pacing()


if __name__ == "__main__":
    main()
