import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { residentialRoute } from "./residential-route";
import { walkView } from "./walk-route";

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
