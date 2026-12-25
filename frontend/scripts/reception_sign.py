"""Puts the company name on the slatted wall behind the reception desk.

steady_wall() replaces the wall in the optical-flow in-between frames, which
cannot follow the repeating slats.

reception-sign.json holds where the sign's corners fall in each media frame
(232-506, on a 1920x1080 picture), measured by fitting one level camera and one
flat wall to the footage. The flowers and door frames stay in front of it.
"""
import json
from functools import cache
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont

DATA = json.loads(Path(__file__).with_name("reception-sign.json").read_text())
QUADS = {int(frame): np.float32(corners) for frame, corners in DATA["quads"].items()}
PLATE = np.float32(DATA["plate"])
PLATE_FRAME = 424  # the wall is clear of flowers here
FONT = "C:/Windows/Fonts/GARABD.TTF"
WIDTH, HEIGHT, PAD = 2640, 350, 160
CORNERS = np.float32([[PAD, PAD], [PAD + WIDTH, PAD], [PAD + WIDTH, PAD + HEIGHT], [PAD, PAD + HEIGHT]])


def blur(image, size):
    return cv.GaussianBlur(image, (0, 0), size)


@cache
def artwork():
    page = Image.new("L", (WIDTH + 2 * PAD, HEIGHT + 2 * PAD), 0)
    draw = ImageDraw.Draw(page)
    for text, capital, top, width in (("LAKSHMI DURGA", 172, 10, 2600), ("INFRASTRUCTURE", 98, 245, 2160)):
        size = 10
        while (box := (font := ImageFont.truetype(FONT, size)).getbbox("H"))[3] - box[1] < capital:
            size += 1
        lengths = [font.getlength(letter) for letter in text]
        gap = (width - sum(lengths)) / (len(text) - 1)
        x = PAD + (WIDTH - width) / 2
        for letter, length in zip(text, lengths):
            draw.text((x, PAD + top - box[1]), letter, font=font, fill=255)
            x += length + gap
    letters = np.asarray(page).astype(np.float32) / 255
    face = np.dstack([np.full_like(letters, c) for c in (196, 232, 255)])
    face *= np.linspace(1, .93, letters.shape[0], dtype=np.float32)[:, None, None]
    face *= 1 - .1 * np.clip(letters - blur(np.roll(letters, (6, 6), (0, 1)), 3), 0, 1)[..., None]
    shadow = np.clip(blur(np.roll(letters, (10, 8), (0, 1)), 7) * .55, 0, 1)
    return letters, face * letters[..., None], shadow, blur(letters, 28) * .75 + blur(letters, 70) * .6


def bare_wall(frame, image, plate, quad):
    """1 where the wall itself shows, 0 where something stands in front of it."""
    if frame >= PLATE_FRAME:
        return np.ones(image.shape[:2], np.float32)
    scale = (quad[1, 0] - quad[0, 0]) / 370
    wall = cv.warpPerspective(blur(plate, max(.5, .6 / scale)), cv.getPerspectiveTransform(PLATE, quad),
                              (1920, 1080), borderMode=cv.BORDER_REPLICATE).astype(np.float32)
    x0, x1 = int(max(0, quad[:, 0].min() - 60)), int(quad[:, 0].max() + 60)
    y0, y1 = int(max(0, quad[:, 1].min() - 60)), int(quad[:, 1].max() + 60)
    real, wall = image[y0:y1, x0:x1].astype(np.float32), wall[y0:y1, x0:x1]
    wall = wall * np.median(real / (wall + 1), axis=(0, 1))
    # A few pixels of slack, so slats that are slightly off do not count.
    unlike = np.min([np.abs(real - np.roll(wall, dx, 1)).max(2) for dx in range(-7, 8)], axis=0)

    def brownness(p):
        return (p[..., 2] - p[..., 0]) / (p[..., 2] + 1)

    brown, expected = brownness(real), blur(brownness(wall), 4)
    pale = np.clip((expected - brown - .06) / .08, 0, 1)
    front = np.maximum(np.clip((blur(unlike, 1) - 16) / 14, 0, 1), pale)
    front = blur(cv.dilate(front, np.ones((3, 3))), 1)
    if frame < 288:
        # Seen through the doors: dark frames, reflections and petals.
        doors = np.clip((.34 - brown) / .12, 0, 1)
        petals = np.clip((real[..., 1] / (real[..., 2] + 1) - .80) / .06, 0, 1) * (real.max(2) > 90)
        pale = np.clip((expected - brown - .03) / .06, 0, 1)
        through = np.maximum(blur(cv.dilate(np.maximum(doors, petals).astype(np.float32), np.ones((3, 3))), 1), pale)
        share = np.clip((288 - frame) / 14, 0, 1)
        front = front * (1 - share) + through * share
    else:
        # Nothing stands in front of the wall right of the flowers.
        tip = np.interp(frame, [288, 320, 344, 368, 392, 424], [516, 464, 412, 384, 366, 352])
        front = front * np.clip((tip + 4 - np.arange(x0, x1)) / 6, 0, 1)[None]
    mask = np.zeros(image.shape[:2], np.float32)
    mask[y0:y1, x0:x1] = 1 - front
    return mask


def half_step(before, after, frame):
    """The homography taking the wall halfway from `before` to `after`, fitted to the slats themselves."""
    h, w = before.shape[:2]
    zoom = w / 1920
    guess = cv.getPerspectiveTransform(QUADS[frame - 1] * zoom, QUADS[frame + 1] * zoom)
    grey = [cv.GaussianBlur(cv.cvtColor(image, cv.COLOR_BGR2GRAY), (0, 0), 1) for image in (before, after)]
    region = np.zeros((h, w), np.uint8)
    region[int(.18 * h):int(.62 * h), :w // 2] = 255  # the slatted wall left of the glass room
    warp = np.linalg.inv(guess).astype(np.float32)
    try:
        _, warp = cv.findTransformECC(grey[1], grey[0], warp, cv.MOTION_HOMOGRAPHY,
                                      (cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT, 200, 1e-6), region, 5)
    except cv.error:
        pass  # keep the measured wall
    whole = np.linalg.inv(warp.astype(np.float64))
    values, vectors = np.linalg.eig(whole / whole[2, 2])
    half = np.real(vectors @ np.diag(np.sqrt(values.astype(complex))) @ np.linalg.inv(vectors))
    return half / half[2, 2]


def steady_wall(picture, frame, before, after):
    """Optical flow cannot follow the repeating slats, so in-between frames show wavy slats
    and smudges over the chair and monitor. Where the two real neighbouring frames agree once
    the wall is moved halfway, take the wall from them instead."""
    h, w = picture.shape[:2]
    zoom = w / 1920
    half = half_step(before, after, frame)

    def move(image, matrix):
        return cv.warpPerspective(image, matrix, (w, h), flags=cv.INTER_CUBIC,
                                  borderMode=cv.BORDER_REPLICATE).astype(np.float32)

    first, second = move(before, half), move(after, np.linalg.inv(half))
    fine = np.clip((16 - blur(np.abs(first - second).max(2), 2 * zoom)) / 8, 0, 1)[..., None]
    agree = np.clip((14 - np.abs(blur(first, 4 * zoom) - blur(second, 4 * zoom)).max(2)) / 6, 0, 1)
    take = blur(cv.erode(agree, np.ones((9, 9))), 3 * zoom)[..., None]
    wall = (first + second) / 2 * fine + first * (1 - fine)
    return np.clip(picture * (1 - take) + wall * take, 0, 255).astype(np.uint8)


def add_sign(picture, frame, source, plate):
    """picture: the output frame, 16:9. source and plate: this frame and PLATE_FRAME at 1920x1080."""
    quad = QUADS.get(frame)
    if quad is None or quad[1, 0] < 5:
        return picture
    h, w = picture.shape[:2]
    zoom = w / 1920
    place = cv.getPerspectiveTransform(CORNERS, quad * zoom)
    shrink = max(1, WIDTH / ((quad[1, 0] - quad[0, 0]) * zoom))

    def lay(layer):
        return cv.warpPerspective(blur(layer, shrink * .38) if shrink > 1.4 else layer, place, (w, h))

    letters, face, shadow, glow = map(lay, artwork())
    # It fades in while still behind the glass, so it never pops into view.
    seen = cv.resize(bare_wall(frame, source, plate, quad), (w, h)) * np.clip((frame - 230) / 36, 0, 1) ** 1.5
    out = picture * (1 - shadow * seen * .8)[..., None]
    light = out * np.float32([.45, .62, .75]) + np.float32([6, 16, 26])
    out = out + light * (np.clip(glow, 0, 1.2) * seen * .6)[..., None]
    out = out * (1 - letters * seen)[..., None] + face * seen[..., None]
    return np.clip(out, 0, 255).astype(np.uint8)
