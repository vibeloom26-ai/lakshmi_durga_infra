import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildings } from "./building-models";
import { residentialScenes } from "./residential-route";

const file = (path: string) => readFileSync(resolve("public", path.slice(1)));

describe("3D buildings", () => {
  it.each(Object.values(buildings))("$label has a GLB model and a still picture", (building) => {
    expect(file(building.src).toString("latin1", 0, 4)).toBe("glTF");
    expect(file(building.still).length).toBeGreaterThan(0);
  });

  it("names the parts the explorer shows and hides", () => {
    const glb = file(buildings.residential.src);
    const json = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12))) as {
      nodes: { name?: string }[];
    };
    const names = json.nodes.map((node) => node.name);
    for (const part of ["site", "storey-0", "storey-3", "storey-4", "roof", "plan"])
      expect(names).toContain(part);
  });
});

it("ships every residential scene as WebP", () => {
  for (const { src } of residentialScenes) expect(file(src).toString("latin1", 8, 12)).toBe("WEBP");
});
