"""Cut generated clips into the stills the residential walk scrolls through.

Each clip travels from one residential picture to a later one. Its colours are eased to
match both pictures, so the walk does not change tone where film and picture meet.
Run scripts/measure-walk-motion.py afterwards.

Needs opencv-python, numpy, pillow and realesrgan-ncnn-vulkan, as build-walkthrough.py does.
Usage: python scripts/add-walk-clips.py NAME CLIP.mp4 FROM TO --esrgan EXE [--frames 32] [--turn-after N]
"""
import argparse
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public/walkthrough/residential"
LIST = ROOT / "src/lib/residential-clips.json"
SIZE = (1600, 900)

options = argparse.ArgumentParser()
for name in ("name", "clip", "start", "end"):
    options.add_argument(name)
options.add_argument("--frames", type=int, default=32)
options.add_argument("--esrgan", type=Path, required=True)
options.add_argument("--turn-after", type=int, help="the clip cuts to another view after this still")
given = options.parse_args()
assert re.fullmatch(r"[a-z-]+", given.name)

video, film = cv.VideoCapture(given.clip), []
while True:
    ok, frame = video.read()
    if not ok:
        break
    film.append(frame)
lab = lambda image: cv.cvtColor(image.astype(np.float32) / 255, cv.COLOR_BGR2LAB)
tone = lambda image: (lab(image).reshape(-1, 3).mean(0), lab(image).reshape(-1, 3).std(0))
ends = [(tone(cv.imread(str(MEDIA / f"{p}.webp"))), tone(film[i])) for p, i in ((given.start, 0), (given.end, -1))]

folder = MEDIA / given.name
shutil.rmtree(folder, ignore_errors=True)
folder.mkdir()
work = Path(tempfile.mkdtemp())
(work / "in").mkdir(), (work / "out").mkdir()
for k in range(1, given.frames + 1):
    cv.imwrite(str(work / f"in/{k}.png"), film[round(k / (given.frames + 1) * (len(film) - 1))])
exe = given.esrgan.resolve()
subprocess.run([exe, "-i", work / "in", "-o", work / "out", "-n", "realesr-animevideov3-x2", "-s", "2"],
               check=True, cwd=exe.parent, stderr=subprocess.DEVNULL)
for k in range(1, given.frames + 1):
    along = k / (given.frames + 1)
    image = lab(cv.imread(str(work / f"out/{k}.png")))
    fixed = [(image - got[0]) * np.clip(want[1] / got[1], 0.85, 1.18) + want[0] for want, got in ends]
    image = cv.cvtColor((fixed[0] * (1 - along) + fixed[1] * along).astype(np.float32), cv.COLOR_LAB2RGB)
    image = cv.resize(np.clip(image, 0, 1), SIZE, interpolation=cv.INTER_AREA)
    image = image + 0.35 * (image - cv.GaussianBlur(image, (0, 0), 1.4))
    Image.fromarray((np.clip(image, 0, 1) * 255).round().astype(np.uint8)).save(folder / f"{k}.webp", quality=80, method=4)
shutil.rmtree(work)

clips = [clip for clip in json.loads(LIST.read_text()) if clip["name"] != given.name]
clip = {"name": given.name, "from": given.start, "to": given.end, "frames": given.frames}
clips.append(clip | ({"turnAfter": given.turn_after} if given.turn_after else {}))
LIST.write_text(json.dumps(sorted(clips, key=lambda clip: clip["from"]), indent=2) + "\n")
print(given.name, len(film), "frames cut to", given.frames, f"{sum(f.stat().st_size for f in folder.iterdir()) // 1024} KB")
