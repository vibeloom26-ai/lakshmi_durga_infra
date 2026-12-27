"""Render only the reviewed frame ranges and preserve each selected outgoing pose.

Run from final-site with opencv-python-headless and imageio-ffmpeg installed.
No external calls, generation, or writes to the original takes.
"""
import json
from pathlib import Path
import subprocess
import sys

import cv2 as cv
import imageio_ffmpeg


PROJECT = Path(__file__).resolve().parents[1]
MEDIA = PROJECT / "walk.local"
REVIEW = PROJECT / "frontend/src/lib/commercial-review.json"
FPS = 24


def frames(clips):
    for index, clip in enumerate(clips):
        folder = MEDIA / clip["folder"]
        last = clip["lastFrame"]
        if clip["chapter"] != index + 2 or not 0 < last <= (96 if index else 288):
            raise ValueError(clip)
        for sample in range(1 if index else 0, last + 1):
            path = folder / f"{sample}.webp"
            image = cv.imread(str(path))
            if image is None or image.shape not in ((720, 1280, 3), (496, 864, 3)):
                raise ValueError(path)
            if image.shape[:2] == (496, 864):
                # Fit inside the 720p review film without changing proportions.
                fitted = cv.resize(image, (1254, 720), interpolation=cv.INTER_CUBIC)
                image = cv.copyMakeBorder(fitted, 0, 0, 13, 13, cv.BORDER_CONSTANT)
            yield image


def save_endpoint(clip):
    # A truncated shot's final approved sample differs from the raw MP4 end.
    folder = MEDIA / clip["folder"]
    frame = clip["lastFrame"]
    src = cv.VideoCapture(str(folder / "take.mp4"))
    try:
        if abs(src.get(cv.CAP_PROP_FPS) - FPS) > .01:
            raise ValueError(folder)
        for _ in range(frame + 1):
            ok, image = src.read()
            if not ok:
                raise IOError(folder)
        decoded = cv.imread(str(folder / f"{frame}.webp"))
        if cv.absdiff(decoded, image).mean() > 6:
            raise ValueError(f"Selected frame does not match {folder} sample {frame}")
        output = folder / f"review-end-{frame}.png"
        if not output.exists() and not cv.imwrite(str(output), image):
            raise IOError(output)
        if cv.norm(image, cv.imread(str(output)), cv.NORM_INF) != 0:
            raise ValueError(f"Review endpoint changed at {output}")
    finally:
        src.release()


def main():
    clips = json.loads(REVIEW.read_text(encoding="utf-8-sig"))
    if "--inspection" not in sys.argv:
        clips = clips[:next((i for i, clip in enumerate(clips) if clip.get("inspectionOnly")), len(clips))]
    expected = 1 + sum(c["lastFrame"] for c in clips)
    for clip in clips[1:]:
        save_endpoint(clip)
    # Give each reviewed edit its own URL, even when an earlier film is playing.
    output = MEDIA / "repair" / f"journey-{expected}.mp4"
    args = [imageio_ffmpeg.get_ffmpeg_exe(), "-loglevel", "error", "-y",
            "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "1280x720", "-r", str(FPS),
            "-i", "-", "-an", "-c:v", "libx264", "-crf", "16", "-preset", "fast",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(output)]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as encoder:
        for image in frames(clips):
            encoder.stdin.write(image.tobytes())
    if encoder.returncode:
        raise RuntimeError("Local review encode failed")
    cap = cv.VideoCapture(str(output))
    try:
        if cap.get(cv.CAP_PROP_FRAME_COUNT) != expected or cap.get(cv.CAP_PROP_FPS) != FPS:
            raise RuntimeError("Review length mismatch")
    finally:
        cap.release()
    print(f"Verified {expected} frames at {FPS} fps in {output}")


if __name__ == "__main__":
    main()
