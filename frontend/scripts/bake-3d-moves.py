"""Turn neighbouring residential pictures into one filmed camera move, without a video service.

For every pair: matched details and each picture's depth give the one 3D camera move that
explains both. Both pictures are then drawn in 3D along that move and joined, so near
things pass far things as they do on film. Stills are spaced so the view moves evenly.

Only use it where the fit is good (most matches within 5 px); pictures that disagree
about the building need a filmed clip instead (add-walk-clips.py).
Run scripts/measure-walk-motion.py --cache DIR first for the matches, and again afterwards.

Needs opencv-python, numpy, pillow, onnxruntime and a Depth Anything V2 small model (.onnx).
Usage: python scripts/bake-3d-moves.py NAME FROM TO --matches DIR --depth MODEL.onnx
       [--frames 32] [--part 0/1] [--sheet FILE.jpg]   (--sheet: a small preview only)
"""
import argparse
import json
import re
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public/walkthrough/residential"
LIST = ROOT / "src/lib/residential-clips.json"
W, H, ASPECT = 480, 272, 16 / 9  # matches are measured at W x H
X, Y = np.meshgrid((np.arange(W) + 0.5) / W, (np.arange(H) + 0.5) / H)
smooth = lambda image, sigma: cv.GaussianBlur(image, (0, 0), sigma)
turned = lambda r: cv.Rodrigues(np.asarray(r, float))[0]


def sample(image, x, y):
    h, w = image.shape[:2]
    return cv.remap(image, (x * w - 0.5).astype(np.float32), (y * h - 0.5).astype(np.float32),
                    cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)


def depth_of(name, model, cache):
    """Nearness from 0 (far) to 1."""
    kept = cache / f"{name}.depth.npy"
    if not kept.exists():
        import onnxruntime
        net = onnxruntime.InferenceSession(str(model), providers=["CPUExecutionProvider"])
        image = cv.resize(cv.imread(str(MEDIA / f"{name}.webp")), (924, 518), interpolation=cv.INTER_AREA)
        image = (image[..., ::-1] / 255.0 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        near = net.run(None, {net.get_inputs()[0].name: image.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze()
        low, high = np.percentile(near, [0.5, 99.5])
        np.save(kept, np.clip((near - low) / (high - low), 0, 1).astype(np.float32))
    return np.load(kept)


# A move p: turn (3), shift (3), log focal length of each picture, then how nearness maps
# to 1/distance: p[8] is the far end of the first picture, p[9] and p[10] belong to the second.
def rays(u, v, focal):
    return np.stack([u / focal, v / focal, np.ones_like(u)], -1)


def project(q, focal):
    z = np.maximum(q[..., 2], 0.05)
    return focal * q[..., 0] / z, focal * q[..., 1] / z, z


def onward(p, u, v, near):
    inverse = p[8] + (1 - p[8]) * near
    return project(rays(u, v, np.exp(p[6])) @ turned(p[:3]).T + p[3:6] * inverse[..., None], np.exp(p[7]))[:2]


def back_again(p, u, v, near):
    inverse = p[9] + p[10] * near
    return project((rays(u, v, np.exp(p[7])) - p[3:6] * inverse[..., None]) @ turned(p[:3]), np.exp(p[6]))[:2]


def solve(a, b, near_a, near_b):
    """The camera move that carries the details at a (picture one) to b (picture two)."""
    n, prior = len(a), 0.0075 * len(a) ** 0.5

    def errors(p):
        x, y = onward(p, *a.T, near_a)
        x2, y2 = back_again(p, *b.T, near_b)
        hold = np.array([p[6], p[7], *(p[:3] * 0.3), (p[8] - 0.25) * 0.3, (p[9] - 0.25) * 0.3]) * prior
        return np.stack([np.r_[x - b[:, 0], x2 - a[:, 0]], np.r_[y - b[:, 1], y2 - a[:, 1]]]), hold

    def cost(p):
        off, hold = errors(p)
        return (0.02**2 * np.log1p((off**2).sum(0) / 0.02**2)).sum() + (hold**2).sum()

    best = None
    for far in (0.1, 0.4):
        for ahead in (-0.3, -0.6, 0.0):
            p, damp = np.array([0, 0, 0, 0, 0, ahead, 0, 0, far, far, 1 - far], float), 1e-2
            now = cost(p)
            for _ in range(60):
                off, hold = errors(p)
                weight = 1 / np.sqrt(1 + (off**2).sum(0) / 0.02**2)
                flat = np.r_[(off * weight).ravel(), hold]
                slope = np.zeros((len(flat), 11))
                for k in range(11):
                    q = p.copy()
                    q[k] += 1e-5
                    off2, hold2 = errors(q)
                    slope[:, k] = (np.r_[(off2 * weight).ravel(), hold2] - flat) / 1e-5
                square, pull = slope.T @ slope, slope.T @ flat
                while damp < 1e6:
                    q = p - np.linalg.solve(square + damp * np.diag(np.diag(square) + 1e-9), pull)
                    q[6:8] = np.clip(q[6:8], -0.5, 0.7)
                    q[8:] = np.clip(q[8:], [0, 0, 0.02], [0.95, 3, 5])
                    if (then := cost(q)) < now:
                        break
                    damp *= 4
                else:
                    break
                done, p, now, damp = now - then < now * 1e-5, q, then, damp / 5
                if done:
                    break
            if best is None or now < best[0]:
                best = now, p
    off = np.hypot(*errors(best[1])[0])[:n]
    return best[1], float(np.median(off) * H), float((off * H < 5).mean())


def leftover(p, near, u, v, goal_u, goal_v, sure, move):
    """What the 3D move leaves out, carried smoothly past the details it was measured on."""
    x, y = move(p, u, v, near)
    off = np.stack([goal_u - x, goal_v - y], -1).astype(np.float32)
    trust = (sure & (np.hypot(*off.transpose(2, 0, 1)) < 0.06)).astype(np.float32)
    close, wide = [smooth(off * trust[..., None], s) / (smooth(trust, s) + e)[..., None] for s, e in ((6, 1e-4), (30, 0.02))]
    use = np.clip(smooth(trust, 6) * 2, 0, 1)[..., None]
    return smooth(close * use + wide * (1 - use), 4)


class Move:
    def __init__(self, first, second, leg, given):
        left, top, size = leg
        there, back = np.load(given.matches / f"{first}--{second}.npy")
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

        def agree(one, other):
            home = cv.remap(other, xx + one[..., 0], yy + one[..., 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
            return np.linalg.norm(one + home, axis=2)

        centred = lambda x, y: ((x - 0.5) * ASPECT, y - 0.5)
        near = [depth_of(name, given.depth, given.matches) for name in (first, second)]
        ax, ay, bx, by = left + X * size, top + Y * size, X + there[..., 0] / W, Y + there[..., 1] / H
        inside = lambda q: (q > 0.01) & (q < 0.99)
        good = (agree(there, back) < 1.5) & inside(ax) & inside(ay) & inside(bx) & inside(by) & (xx % 6 == 0) & (yy % 6 == 0)
        pick = lambda image, x, y: sample(image, x[good][:, None], y[good][:, None])[:, 0]
        self.p, off, share = solve(np.stack(centred(ax[good], ay[good]), 1), np.stack(centred(bx[good], by[good]), 1),
                                   pick(near[0], ax, ay), pick(near[1], bx, by))
        print(f"{first} -> {second}: {good.sum()} details, {off:.1f} px off, {share:.0%} within 5 px", flush=True)
        # The same matches, seen from either picture, give the leftover shifts.
        u, v = centred(X, Y)
        cx, cy = (X - left) / size, (Y - top) / size
        shift = sample(there, cx, cy)
        sure = (cx > 0) & (cx < 1) & (cy > 0) & (cy < 1) & (sample((agree(there, back) < 2).astype(np.float32), cx, cy) > 0.9)
        small = [cv.resize(n, (W, H), interpolation=cv.INTER_AREA) for n in near]
        self.rest = [
            leftover(self.p, small[0], u, v, *centred(cx + shift[..., 0] / W, cy + shift[..., 1] / H), sure, onward),
            leftover(self.p, small[1], u, v, *centred(left + (X + back[..., 0] / W) * size, top + (Y + back[..., 1] / H) * size),
                     agree(back, there) < 2, back_again),
        ]
        self.near, self.names = near, (first, second)

    def place(self, side, u, v, near, rest, t):
        """Where each detail of one picture is on screen at t, and how near it is."""
        p = self.p
        whole, part = turned(p[:3]), turned(p[:3] * t)
        shift = part @ (whole.T @ p[3:6]) * t  # the camera travels in a straight line
        if side == 0:
            inverse = p[8] + (1 - p[8]) * near
            q = rays(u, v, np.exp(p[6]))
        else:
            inverse = p[9] + p[10] * near
            q = (rays(u, v, np.exp(p[7])) - p[3:6] * inverse[..., None]) @ whole
        x, y, z = project(q @ part.T + shift * inverse[..., None], np.exp(p[6] * (1 - t) + p[7] * t))
        keep = t if side == 0 else 1 - t
        return x + keep * rest[..., 0], y + keep * rest[..., 1], inverse / z

    def pace(self):
        """How far the view has moved by each of 41 steps."""
        u, v = (X[::8, ::8] - 0.5) * ASPECT, Y[::8, ::8] - 0.5
        near, rest = sample(self.near[0], X[::8, ::8], Y[::8, ::8]), self.rest[0][::8, ::8]
        seen = np.array([self.place(0, u, v, near, rest, t)[:2] for t in np.linspace(0, 1, 41)])
        on = (np.abs(seen[:, 0]) < ASPECT / 2) & (np.abs(seen[:, 1]) < 0.5)
        steps = np.hypot(*np.diff(seen, axis=0).transpose(1, 0, 2, 3))
        return np.r_[0, np.cumsum([step[a].mean() if a.any() else 0.01 for step, a in zip(steps, on)])]

    def load(self, size):
        w, h = size
        x, y = np.meshgrid((np.arange(w, dtype=np.float32) + 0.5) / w, (np.arange(h, dtype=np.float32) + 0.5) / h)
        self.grid = x, y
        self.sides = []
        for name, near, rest in zip(self.names, self.near, self.rest):
            image = cv.resize(cv.imread(str(MEDIA / f"{name}.webp")), size, interpolation=cv.INTER_AREA)
            near, rest = cv.resize(near, size), cv.resize(rest, size)
            # Drop the smeared depth along outlines, and fade towards the picture's own border.
            steep = np.hypot(cv.Sobel(near, cv.CV_32F, 1, 0), cv.Sobel(near, cv.CV_32F, 0, 1)) * w / 960
            border = np.minimum(np.minimum(x, 1 - x) * ASPECT, np.minimum(y, 1 - y))
            self.sides.append((image, near, rest, np.exp(-((steep * 4) ** 2)) + 1e-4, np.clip(border / 0.06, 0.002, 1)))

    def draw(self, t, mix=(0.2, 0.6)):
        """The view at t; the two pictures are joined from mix[0] over the next mix[1] of the move."""
        x, y = self.grid
        h, w = x.shape
        views, held = [], []
        for side, (image, near, rest, solid, border) in enumerate(self.sides):
            sx, sy, close = self.place(side, (x - 0.5) * ASPECT, y - 0.5, near, rest, t)
            px, py = (sx / ASPECT + 0.5).ravel() * w - 0.5, (sy + 0.5).ravel() * h - 0.5
            weight = np.exp(np.clip(8 * close.ravel(), -30, 30)) * solid.ravel()
            ix, iy = np.floor(px).astype(np.int32), np.floor(py).astype(np.int32)
            fx, fy = px - ix, py - iy
            total = np.zeros((4, (w + 2) * (h + 2)))
            # Nearer details win; what lands on each pixel is a place in the picture, not a colour.
            for i in (0, 1):
                for j in (0, 1):
                    on = (ix + i >= -1) & (ix + i <= w) & (iy + j >= -1) & (iy + j <= h)
                    at = (iy[on] + j + 1) * (w + 2) + ix[on] + i + 1
                    part = (fx[on] if i else 1 - fx[on]) * (fy[on] if j else 1 - fy[on])
                    full = part * weight[on]
                    for k, value in enumerate((full, full * x.ravel()[on], full * y.ravel()[on], part * solid.ravel()[on])):
                        total[k] += np.bincount(at, value, total.shape[1])
            total = total.reshape(4, h + 2, w + 2)[:, 1:-1, 1:-1].astype(np.float32)
            there = total[0] > 1e-12
            mx, my = [np.where(there, total[k] / np.maximum(total[0], 1e-12), 0).astype(np.float32) for k in (1, 2)]
            # Small gaps take their neighbours' place in the picture.
            known = there.astype(np.float32)
            for sigma in (1.5, 6, 24, 90):
                spread = smooth(known, sigma)
                gap = (known == 0) & (spread > 1e-4)
                for m in (mx, my):
                    m[gap] = (smooth(m * known, sigma) / np.maximum(spread, 1e-4))[gap]
                known[gap] = 1
            dense = total[3] / max(1e-6, float(np.median(total[3][there])))
            hold = smooth(np.clip(dense / 0.3, 0, 1), 1.2) * sample(border, mx, my)
            views.append(cv.remap(image, mx * w - 0.5, my * h - 0.5, cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE))
            held.append(hold + 1e-5)
        turn = np.clip((t - mix[0]) / mix[1], 0, 1)
        turn = turn * turn * (3 - 2 * turn)
        # Slide what still disagrees together before joining, so nothing shows double.
        if 0 < turn < 1:
            grey = [cv.resize(cv.cvtColor(view, cv.COLOR_BGR2GRAY), (W, H), interpolation=cv.INTER_AREA) for view in views]
            flow = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
            both = [flow.calc(*pair, None) for pair in (grey, grey[::-1])]
            seen = cv.resize(np.minimum(*held), (W, H), interpolation=cv.INTER_AREA) > 0.5
            yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
            for side, share in ((0, turn), (1, 1 - turn)):
                one, other = both[side], both[1 - side]
                home = cv.remap(other, xx + one[..., 0], yy + one[..., 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
                # Only small shifts that both views show, carried gently: a strong pull bends straight lines.
                trust = np.exp(-((np.linalg.norm(one + home, axis=2) / 1.5) ** 2)) * (np.linalg.norm(one, axis=2) < 7)
                trust = (trust * seen).astype(np.float32)
                slide = cv.resize(smooth(one * trust[..., None], 16) / (smooth(trust, 16) + 0.15)[..., None], (w, h)) * (w / W, h / H)
                mx, my = [(g - share * slide[..., k]).astype(np.float32) for k, g in enumerate((x * w - 0.5, y * h - 0.5))]
                views[side] = cv.remap(views[side], mx, my, cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE)
                held[side] = cv.remap(held[side], mx, my, cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        a, b = held
        wa, wb = a * (1 - turn) + a * np.clip(1 - b, 0, 1) * turn, b * turn + b * np.clip(1 - a, 0, 1) * (1 - turn)
        return (views[0] * wa[..., None] + views[1].astype(np.float32) * wb[..., None]) / (wa + wb)[..., None]


def main():
    options = argparse.ArgumentParser()
    for name in ("name", "start", "end"):
        options.add_argument(name)
    options.add_argument("--matches", type=Path, required=True)
    options.add_argument("--depth", type=Path, required=True)
    options.add_argument("--frames", type=int, default=32)
    options.add_argument("--part", default="0/1", help="only every n-th still, e.g. 0/2 and 1/2 side by side")
    options.add_argument("--sheet", type=Path)
    given = options.parse_args()
    assert re.fullmatch(r"[a-z-]+", given.name)
    text = (ROOT / "src/lib/residential-route.ts").read_text(encoding="utf8")
    names, number = re.findall(r'scene\("([^"]+)"', text), r"(-?[\d.]+)"
    legs = re.findall(rf"^  (?:leg\({number}, {number}, {number}|\{{ next)", text[text.index("residentialLegs"):], re.M)
    first, last = names.index(given.start), names.index(given.end)
    moves = [Move(names[i], names[i + 1], tuple(map(float, legs[i])), given) for i in range(first, last)]
    paces = [move.pace() for move in moves]
    ends = np.r_[0, np.cumsum([pace[-1] for pace in paces])]
    print("length", ends.round(2), flush=True)
    size = (480, 270) if given.sheet else (1600, 900)
    folder = MEDIA / given.name
    folder.mkdir(exist_ok=True) if not given.sheet else None
    loaded, tiles = None, []
    nth, parts = map(int, given.part.split("/"))
    for k in range(1, given.frames + 1):
        if k % parts != nth:
            continue
        far = k / (given.frames + 1) * ends[-1]
        i = min(len(moves) - 1, int(np.searchsorted(ends, far, side="right")) - 1)
        t = float(np.interp(far - ends[i], paces[i], np.linspace(0, 1, 41)))
        if loaded != i:
            for move in moves:
                move.sides = None
            moves[i].load(size)
            loaded = i
        image = moves[i].draw(t)
        if given.sheet:
            tiles.append(np.clip(image, 0, 255).astype(np.uint8))
            continue
        image = image + 0.3 * (image - smooth(image, 1.4))
        Image.fromarray(np.clip(image[..., ::-1], 0, 255).round().astype(np.uint8)).save(folder / f"{k}.webp", quality=82, method=4)
    if given.sheet:
        tiles += [tiles[0] * 0] * (-len(tiles) % 4)
        cv.imwrite(str(given.sheet), np.vstack([np.hstack(tiles[i:i + 4]) for i in range(0, len(tiles), 4)]))
    elif nth == 0:
        clips = [clip for clip in json.loads(LIST.read_text()) if clip["name"] != given.name]
        clips.append({"name": given.name, "from": given.start, "to": given.end, "frames": given.frames})
        LIST.write_text(json.dumps(sorted(clips, key=lambda clip: clip["from"]), indent=2) + "\n")


if __name__ == "__main__":
    main()
