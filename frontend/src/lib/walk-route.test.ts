import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { residentialRoute } from "./residential-route";
import { uprightFocus, walkView } from "./walk-route";

describe.each([residentialRoute])("$id walk", ({ at, legs, motion, rooms, scenes }) => {
  it("has one leg between each pair of scenes", () => {
    expect(legs).toHaveLength(scenes.length - 1);
  });

  it("starts at the first scene, ends at the last and never goes backwards", () => {
    expect(at(-1)).toEqual({ leg: 0, t: 0 });
    expect(at(2)).toEqual({ leg: legs.length - 1, t: 1 });
    let before = 0;
    for (let i = 0; i <= 500; i++) {
      const { leg, t } = at(i / 500);
      expect(leg + t).toBeGreaterThanOrEqual(before - 1e-9);
      before = leg + t;
    }
  });

  it("moves the camera from the whole picture to the next one's place", () => {
    for (const { next } of legs) {
      expect(walkView(next, 0)).toEqual([0, 0, 1].map((n) => expect.closeTo(n)));
      expect(walkView(next, 1)).toEqual(next.map((n) => expect.closeTo(n)));
    }
  });

  it("visits every room once, in order", () => {
    const visited = scenes.map((scene) => scene.room);
    expect(visited).toEqual([...visited].sort((a, b) => a - b));
    expect(new Set(visited).size).toBe(rooms.length);
  });

  it("turns upright screens smoothly, inside the picture", () => {
    for (let i = 0; i < legs.length; i++) {
      const focus = legs[i]!.focus;
      if (!focus) continue;
      for (const x of focus) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(1);
      }
      // A leg starts where its neighbour ended, so the view never jumps.
      const before = legs[i - 1]?.focus?.[1] ?? 0.5;
      expect(focus[0]).toBeCloseTo(before);
      expect(Math.abs(focus[1] - focus[0])).toBeLessThan(0.1);
    }
  });

  it("ships every scene as WebP", () => {
    for (const { src } of scenes)
      expect(readFileSync(resolve("public", src.slice(1))).toString("latin1", 8, 12)).toBe("WEBP");
  });

  it("ships motion for every leg, if any", () => {
    if (!motion) return;
    const size = readFileSync(resolve("public", motion.src.slice(1))).byteLength;
    expect(size).toBe(legs.length * motion.width * motion.height * 4);
  });
});

describe("uprightFocus", () => {
  const plain = { name: "c", from: "a", to: "b", frames: 20 };
  const clip = { ...plain, upright: { first: 8, last: 12, x: 0.8, ease: 3 } };

  it("looks to the side only around the stills that ask for it", () => {
    expect(uprightFocus(plain, 10)).toBe(0.5);
    expect(uprightFocus(clip, 4)).toBe(0.5);
    expect(uprightFocus(clip, 8)).toBeCloseTo(0.8);
    expect(uprightFocus(clip, 12)).toBeCloseTo(0.8);
    expect(uprightFocus(clip, 16)).toBe(0.5);
  });

  it("eases there and back", () => {
    const path = Array.from({ length: 21 }, (_, k) => uprightFocus(clip, k));
    for (let k = 1; k < path.length; k++)
      expect(Math.abs(path[k]! - path[k - 1]!)).toBeLessThan(0.15);
  });
});
