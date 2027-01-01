/**
 * Builds public/models/residential-building.glb from code, no paid tools needed.
 *
 * The outside follows assets/residential-originals/01_01C_Exterior.png. The images hold no
 * measurements and no plan, so sizes and the room layout are illustrative.
 * Nodes: "site", "storey-0" to "storey-4", "roof", and "plan" (the furnished
 * apartment on storey 2), which building-explorer.tsx shows and hides.
 *
 * Usage: node scripts/build-residence-model.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// GLTFExporter expects the browser's FileReader.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    void blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};

const paint = (name, color, roughness = 0.8, extra = {}) =>
  new THREE.MeshStandardMaterial({ name, color, roughness, metalness: 0, ...extra });
const M = {
  stone: paint("ivory-stone", 0xd8cfc0),
  dark: paint("dark-stone", 0x39383a, 0.6),
  wood: paint("walnut", 0x6d3f22, 0.6),
  glass: paint("lit-glass", 0x8a6a45, 0.15, { emissive: 0xffb765, emissiveIntensity: 0.55 }),
  rail: paint("clear-glass", 0xbcd4dc, 0.1, { transparent: true, opacity: 0.28 }),
  metal: paint("bronze", 0x4a3a2c, 0.4, { metalness: 0.6 }),
  led: paint("light-strip", 0xfff0d2, 0.5, { emissive: 0xffe6b8, emissiveIntensity: 1.6 }),
  leaf: paint("foliage", 0x44702f, 0.95),
  bark: paint("bark", 0x59412f, 0.95),
  road: paint("wet-road", 0x23262b, 0.35),
  paving: paint("paving", 0x77706a, 0.7),
  line: paint("road-line", 0xd9d9d4, 0.8),
  floor: paint("floor-tile", 0xb9ab9a, 0.45),
  fabric: paint("fabric", 0xd6c9b6, 0.95),
  marble: paint("dark-marble", 0x2f2a28, 0.3),
  rug: paint("rug", 0x8d7f70, 1),
};

/** Collects shapes for one node and merges them per material to keep draw calls low. */
class Part {
  shapes = new Map();
  constructor(name) {
    this.name = name;
  }
  add(material, geometry, x = 0, y = 0, z = 0, turn = 0) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.deleteAttribute("uv");
    if (turn) flat.rotateY(turn);
    flat.translate(x, y, z);
    if (!this.shapes.has(material)) this.shapes.set(material, []);
    this.shapes.get(material).push(flat);
    return this;
  }
  /** A box given by its centre on the ground plane and its underside. */
  box(material, x, bottom, z, width, height, depth, turn = 0) {
    return this.add(
      material,
      new THREE.BoxGeometry(width, height, depth),
      x,
      bottom + height / 2,
      z,
      turn,
    );
  }
  build() {
    const group = new THREE.Group();
    group.name = this.name;
    for (const [material, list] of this.shapes) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.name = `${this.name}-${material.name}`;
      group.add(mesh);
    }
    return group;
  }
}

/** A flat slab with rounded corners. Corner radii: front-left, front-right, back-right, back-left. */
function slab(x0, x1, z0, z1, thickness, radii) {
  const [fl, fr, br, bl] = radii;
  const s = new THREE.Shape();
  // Shape y runs towards the back, so front (z1) is -z1.
  s.moveTo(x0 + fl, -z1);
  s.lineTo(x1 - fr, -z1);
  if (fr) s.absarc(x1 - fr, -z1 + fr, fr, -Math.PI / 2, 0, false);
  s.lineTo(x1, -z0 - br);
  if (br) s.absarc(x1 - br, -z0 - br, br, 0, Math.PI / 2, false);
  s.lineTo(x0 + bl, -z0);
  if (bl) s.absarc(x0 + bl, -z0 - bl, bl, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, -z1 + fl);
  if (fl) s.absarc(x0 + fl, -z1 + fl, fl, Math.PI, Math.PI * 1.5, false);
  const geometry = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 10,
  });
  return geometry.rotateX(-Math.PI / 2);
}

let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
function bush(part, x, y, z, size) {
  const g = new THREE.IcosahedronGeometry(size, 2);
  const p = g.attributes.position;
  // Shared corners must move together or the shape splits open.
  const moved = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => n.toFixed(3)).join();
    if (!moved.has(key)) moved.set(key, 0.84 + random() * 0.26);
    p.setXYZ(i, ...[p.getX(i), p.getY(i), p.getZ(i)].map((n) => n * moved.get(key)));
  }
  // Outward normals shade the clump as one soft mass instead of facets.
  const n = g.attributes.normal;
  const out = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    out.fromBufferAttribute(p, i).normalize();
    n.setXYZ(i, out.x, out.y, out.z);
  }
  part.add(M.leaf, g, x, y, z);
}
function tree(part, x, z, height) {
  part.add(M.bark, new THREE.CylinderGeometry(0.12, 0.22, height * 0.6, 7), x, height * 0.3, z);
  for (let i = 0; i < 7; i++) {
    const turn = (i / 7) * Math.PI * 2;
    const reach = i ? height * 0.17 : 0;
    bush(
      part,
      x + Math.cos(turn) * reach,
      height * (0.66 + random() * 0.24),
      z + Math.sin(turn) * reach,
      height * 0.19,
    );
  }
}

// Building: x -7 to 7, z -9 (back) to 9 (street). Storey height 3.3.
const X = 7;
const Z = 9;
const H = 3.3;
const COUNT = 5;
const PLAN = 2;

function windows(part, y, along, from, to, at, out) {
  // along "x" faces front/back, along "z" faces the sides.
  const length = to - from;
  const middle = (from + to) / 2;
  const put = (material, centre, bottom, long, tall, thick, shift) =>
    along === "x"
      ? part.box(material, centre, bottom, at + out * shift, long, tall, thick)
      : part.box(material, at + out * shift, bottom, centre, thick, tall, long);
  put(M.glass, middle, y + 0.35, length, H - 0.8, 0.12, 0.02);
  const panes = Math.max(2, Math.round(length / 1.3));
  for (let i = 0; i <= panes; i++)
    put(M.metal, from + (length * i) / panes, y + 0.35, 0.08, H - 0.8, 0.1, 0.1);
  put(M.metal, middle, y + 0.3, length, 0.08, 0.12, 0.1);
  put(M.metal, middle, y + H - 0.5, length, 0.08, 0.12, 0.1);
}

function balcony(part, y, x0, x1, z0, z1, radii) {
  part.add(M.stone, slab(x0, x1, z0, z1, 0.3, radii), 0, y - 0.3, 0);
  part.add(M.wood, slab(x0 + 0.15, x1 - 0.15, z0, z1 - 0.15, 0.04, radii), 0, y - 0.35, 0);
  part.add(M.led, slab(x0 - 0.03, x1 + 0.03, z0, z1 + 0.03, 0.05, radii), 0, y - 0.2, 0);
}

const storeys = [];
for (let level = 0; level < COUNT; level++) {
  const part = new Part(`storey-${level}`);
  const y = level * H;
  part.box(M.stone, 0, y - 0.15, 0, X * 2, 0.15, Z * 2);
  // Walls, with openings filled by window bands.
  const wall = (x0, x1, z0, z1) =>
    part.box(M.stone, (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, H - 0.15, z1 - z0);
  const sill = (x0, x1, z0, z1) => {
    part.box(M.stone, (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 0.35, z1 - z0);
    part.box(M.stone, (x0 + x1) / 2, y + H - 0.45, (z0 + z1) / 2, x1 - x0, 0.3, z1 - z0);
  };
  const T = 0.25;
  // Front: window, stone panel, then the glazed corner.
  wall(-X, -5.8, Z - T, Z);
  sill(-5.8, -3.6, Z - T, Z);
  windows(part, y, "x", -5.8, -3.6, Z - T / 2, 1);
  wall(-3.6, -0.6, Z - T, Z);
  sill(-0.6, X, Z - T, Z);
  windows(part, y, "x", -0.6, X - 0.05, Z - T / 2, 1);
  // Right side: glazed corner, stone, green wall, rear window.
  sill(X - T, X, 3, Z);
  windows(part, y, "z", 3, Z - 0.05, X - T / 2, 1);
  wall(X - T, X, 0.2, 3);
  sill(X - T, X, -2.4, 0.2);
  windows(part, y, "z", -2.4, 0.2, X - T / 2, 1);
  wall(X - T, X, -4.6, -2.4);
  sill(X - T, X, -8, -4.6);
  windows(part, y, "z", -8, -4.6, X - T / 2, 1);
  wall(X - T, X, -Z, -8);
  // Left and back are plain with a few windows; the images do not show them.
  for (const [from, to, glazed] of [
    [-Z, -5, false],
    [-5, -2, true],
    [-2, 3, false],
    [3, 6, true],
    [6, Z, false],
  ]) {
    if (!glazed) wall(-X, -X + T, from, to);
    else {
      sill(-X, -X + T, from, to);
      windows(part, y, "z", from, to, -X + T / 2, -1);
    }
  }
  for (const [from, to, glazed] of [
    [-X, -4, false],
    [-4, -1, true],
    [-1, 2, false],
    [2, 5, true],
    [5, X, false],
  ]) {
    if (!glazed) wall(from, to, -Z, -Z + T);
    else {
      sill(from, to, -Z, -Z + T);
      windows(part, y, "x", from, to, -Z + T / 2, -1);
    }
  }
  if (level > 0) {
    // The corner balcony wraps the front right; smaller ones sit left and rear.
    balcony(part, y, -0.8, X + 2, 1.5, Z + 2, [0.4, 1.4, 0, 0]);
    part.box(M.rail, 3.6, y, Z + 1.9, 7.6, 1.05, 0.04);
    part.box(M.metal, 3.6, y + 1.05, Z + 1.9, 7.8, 0.06, 0.08);
    part.box(M.rail, X + 1.9, y, 5.6, 0.04, 1.05, 7.4);
    part.box(M.metal, X + 1.9, y + 1.05, 5.6, 0.08, 0.06, 7.6);
    part.box(M.rail, -0.75, y, Z + 1, 0.04, 1.05, 1.8);
    balcony(part, y, -6, -3.4, Z - 0.1, Z + 1.3, [0.3, 0.3, 0, 0]);
    part.box(M.rail, -4.7, y, Z + 1.22, 2.4, 1.05, 0.04);
    part.box(M.metal, -4.7, y + 1.05, Z + 1.22, 2.5, 0.06, 0.08);
    balcony(part, y, X - 0.1, X + 1.3, -7.8, -4.8, [0, 0.3, 0.3, 0]);
    part.box(M.rail, X + 1.22, y, -6.3, 0.04, 1.05, 2.8);
    part.box(M.metal, X + 1.22, y + 1.05, -6.3, 0.08, 0.06, 2.9);
    for (const [x, z] of [
      [2.4, Z + 1.4],
      [X + 1.4, 3],
      [-4, Z + 0.8],
      [X + 0.8, -5.4],
    ]) {
      part.add(M.dark, new THREE.CylinderGeometry(0.28, 0.22, 0.5, 10), x, y + 0.25, z);
      bush(part, x, y + 0.85, z, 0.5);
    }
    // Wall lights on the stone panel.
    part.box(M.led, -2.1, y + 1.5, Z + 0.08, 0.12, 0.5, 0.12);
  }
  // Living green strip and the light-edged stone frame, storey by storey.
  part.box(M.leaf, X + 0.06, y, -3.5, 0.14, H, 1);
  part.box(M.stone, -X - 0.1, y, Z + 0.6, 0.5, H, 1.6);
  part.box(M.led, -X - 0.1, y, Z + 1.42, 0.5, H, 0.05);
  part.box(M.stone, -3.05, y, Z + 0.6, 0.45, H, 1.6);
  part.box(M.led, -3.05, y, Z + 1.42, 0.45, H, 0.05);
  storeys.push(part.build());
}

const roof = new Part("roof");
{
  const y = COUNT * H;
  roof.add(M.stone, slab(-X - 0.35, X + 2.6, -Z, Z + 2.6, 0.5, [1.2, 2, 0.6, 0.4]), 0, y, 0);
  roof.add(M.wood, slab(-X, X + 2.4, -Z + 0.2, Z + 2.4, 0.05, [1.2, 2, 0.6, 0.4]), 0, y - 0.06, 0);
  roof.add(
    M.led,
    slab(-X - 0.4, X + 2.65, -Z - 0.05, Z + 2.65, 0.08, [1.2, 2, 0.6, 0.4]),
    0,
    y + 0.2,
    0,
  );
  for (let i = 0; i < 5; i++) roof.box(M.led, 0.5 + i * 1.8, y - 0.09, Z + 1.3, 0.16, 0.03, 0.16);
  roof.box(M.stone, -2, y + 0.5, -4, 5, 1.8, 4);
  for (let i = 0; i < 5; i++) bush(roof, X + 0.6, y + 0.8, -7.5 + i * 1.4, 0.55);
}

const site = new Part("site");
{
  site.box(M.paving, 0, -0.45, 0, 32, 0.3, 36);
  site.box(M.road, 0, -0.5, 24.5, 46, 0.3, 11);
  site.box(M.paving, 0, -0.4, 18, 46, 0.25, 2.4);
  for (let i = -5; i <= 5; i++) site.box(M.line, i * 4, -0.19, 24.5, 2, 0.01, 0.14);
  // Boundary wall, broken by the dark stone gate portal and the car gate.
  const front = 16.4;
  const run = (x0, x1) => site.box(M.stone, (x0 + x1) / 2, -0.15, front, x1 - x0, 2.3, 0.35);
  run(-16, -11.6);
  run(-5.4, 5.6);
  run(10.4, 16);
  site.box(M.stone, -16, -0.15, 0, 0.35, 2.3, 33);
  site.box(M.stone, 16, -0.15, 0, 0.35, 2.3, 33);
  site.box(M.stone, 0, -0.15, -16.5, 32, 2.3, 0.35);
  site.box(M.dark, -11.1, -0.15, front, 1, 3.5, 1.5);
  site.box(M.dark, -5.9, -0.15, front, 1, 3.5, 1.5);
  site.box(M.dark, -8.5, 3.35, front, 6.2, 0.55, 1.5);
  site.box(M.wood, -8.5, 3.29, front, 4.2, 0.06, 1.4);
  for (const x of [-10.55, -6.45]) site.box(M.led, x, -0.15, front + 0.76, 0.07, 3.5, 0.03);
  for (const side of [-1, 1]) {
    const hinge = -8.5 + side * 2.05;
    // Slatted doors standing open.
    for (let i = 0; i < 9; i++)
      site.box(M.wood, hinge - side * 0.05 * i, -0.1, front - 0.2 - i * 0.2, 0.08, 3.1, 0.15);
  }
  for (let i = 0; i < 22; i++) site.box(M.metal, 5.7 + i * 0.22, -0.1, front, 0.06, 2.1, 0.06);
  site.box(M.metal, 8, 1.95, front, 4.8, 0.08, 0.08);
  for (let i = 0; i < 11; i++) {
    bush(site, -5 + i, 0.05, front + 0.75, 0.42);
    if (i % 3 === 1) site.box(M.led, -5 + i, -0.12, front + 0.4, 0.2, 0.06, 0.1);
  }
  for (const [x, z, height] of [
    [-13.5, 19, 8],
    [-13, 9, 8.5],
    [-13, 0, 8],
    [-12.5, -9, 9],
    [13.6, 1, 6],
    [13.4, -5, 7],
    [13, -11, 8.5],
    [0, -13.8, 8],
    [-6.5, -13.5, 7],
    [7, -13.6, 7.5],
  ])
    tree(site, x, z, height);
  for (const x of [-16, 6.5, 19]) {
    site.add(M.metal, new THREE.CylinderGeometry(0.06, 0.09, 6, 8), x, 2.8, 19);
    site.box(M.led, x, 5.75, 19.5, 0.3, 0.1, 0.9);
  }
}

// The furnished apartment. Room names match src/lib/residential-route.ts.
const plan = new Part("plan");
{
  const y = PLAN * H;
  plan.box(M.floor, 0, y, 0, X * 2 - 0.5, 0.04, Z * 2 - 0.5);
  const inner = (x, z, width, depth) => plan.box(M.stone, x, y, z, width, 2.7, depth);
  // Living (front right), dining and kitchen (front left), core, bedroom (rear right).
  inner(-0.2, -1.2, 0.15, 3.2);
  inner(3.3, -1.6, 5.4, 0.15);
  inner(-5.2, -0.2, 3, 0.15);
  inner(-1.5, -2.8, 2.6, 0.15);
  inner(-2.8, -5.8, 0.15, 6);
  inner(0.6, -6.6, 0.15, 4.4);
  const chair = (x, z, turn = 0) => {
    plan.box(M.fabric, x, y + 0.25, z, 0.5, 0.25, 0.5, turn);
    plan.box(
      M.fabric,
      x - Math.sin(turn) * 0.22,
      y + 0.5,
      z - Math.cos(turn) * 0.22,
      0.5,
      0.45,
      0.1,
      turn,
    );
  };
  const pot = (x, z) => {
    plan.add(M.dark, new THREE.CylinderGeometry(0.28, 0.22, 0.55, 10), x, y + 0.28, z);
    bush(plan, x, y + 1, z, 0.55);
  };
  // Living room
  plan.box(M.rug, 3.6, y + 0.04, 4.6, 4.6, 0.03, 3.6);
  plan.box(M.fabric, 3.4, y + 0.05, 6.6, 4, 0.45, 1);
  plan.box(M.fabric, 3.4, y + 0.5, 7, 4, 0.45, 0.25);
  plan.box(M.fabric, 5.3, y + 0.05, 5.3, 1, 0.45, 1.8);
  plan.box(M.marble, 3.3, y + 0.05, 4.6, 1.6, 0.35, 1);
  plan.box(M.dark, 3.4, y, 1.1, 4.4, 2.7, 0.2);
  plan.box(M.wood, 3.4, y + 0.2, 1.4, 3.6, 0.35, 0.4);
  plan.box(M.marble, 3.4, y + 1, 1.25, 2.2, 1.2, 0.08);
  pot(0.8, 1.6);
  pot(6.1, 1.6);
  // Dining
  plan.box(M.fabric, -3.3, y + 0.7, 5.6, 3.4, 0.08, 1.2);
  for (const x of [-4.4, -2.2]) plan.box(M.fabric, x, y, 5.6, 0.25, 0.7, 0.8);
  for (const x of [-4.5, -3.7, -2.9, -2.1]) {
    chair(x, 4.7);
    chair(x, 6.5, Math.PI);
  }
  pot(-6.2, 7.8);
  // Kitchen
  plan.box(M.wood, -5.2, y, 0.25, 3, 2.3, 0.6);
  plan.box(M.wood, -6.4, y, 1.7, 0.6, 0.9, 2.2);
  plan.box(M.marble, -6.4, y + 0.9, 1.7, 0.62, 0.05, 2.2);
  plan.box(M.marble, -4.2, y, 2.5, 2.4, 0.95, 0.9);
  for (const x of [-4.9, -4.2, -3.5]) chair(x, 3.3, Math.PI);
  // Lift lobby
  plan.box(M.dark, -1.5, y, -8, 2.2, 2.7, 1.4);
  plan.box(M.wood, -1.5, y, -7.28, 1.1, 2.2, 0.06);
  plan.box(M.led, -2.25, y, -7.27, 0.05, 2.7, 0.05);
  plan.box(M.led, -0.75, y, -7.27, 0.05, 2.7, 0.05);
  pot(0.1, -5);
  // Staircase
  for (let i = 0; i < 11; i++) {
    plan.box(M.wood, -5.9 + i * 0.28, y + 0.15 + i * 0.23, -1.3, 0.3, 0.09, 1.3);
    plan.box(M.led, -5.9 + i * 0.28, y + 0.12 + i * 0.23, -1.3, 0.22, 0.03, 1.2);
  }
  // Bedroom
  plan.box(M.rug, 3.8, y + 0.04, -5, 4.2, 0.03, 3.6);
  plan.box(M.fabric, 3.8, y + 0.05, -6.2, 2.3, 0.5, 2.6);
  plan.box(M.wood, 3.8, y + 0.05, -7.6, 4.4, 1.3, 0.12);
  plan.box(M.fabric, 3.8, y + 0.55, -7.2, 1.9, 0.18, 0.5);
  plan.box(M.wood, 2.2, y, -7.3, 0.6, 0.5, 0.5);
  plan.box(M.wood, 5.4, y, -7.3, 0.6, 0.5, 0.5);
  plan.box(M.led, 2.2, y + 0.5, -7.3, 0.18, 0.25, 0.18);
  plan.box(M.led, 5.4, y + 0.5, -7.3, 0.18, 0.25, 0.18);
  plan.box(M.fabric, 3.8, y + 0.05, -4.5, 1.9, 0.45, 0.5);
  plan.box(M.wood, -5, y, -8.3, 3.6, 2.3, 0.6);
  // Balcony
  for (const x of [3.2, 5.8]) {
    plan.box(M.fabric, x, y + 0.05, Z + 0.9, 0.9, 0.4, 0.9);
    plan.box(M.fabric, x, y + 0.45, Z + 0.5, 0.9, 0.4, 0.2);
  }
  plan.add(M.metal, new THREE.CylinderGeometry(0.3, 0.2, 0.45, 12), 4.5, y + 0.25, Z + 0.9);
}

const scene = new THREE.Scene();
scene.name = "residential-building";
scene.add(site.build(), ...storeys, roof.build(), plan.build());
const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
const out = resolve(import.meta.dirname, "../public/models/residential-building.glb");
await mkdir(resolve(out, ".."), { recursive: true });
await writeFile(out, Buffer.from(glb));
let triangles = 0;
let meshes = 0;
scene.traverse((o) => {
  if (!o.isMesh) return;
  meshes++;
  triangles += o.geometry.attributes.position.count / 3;
});
console.log(
  `${out}: ${(glb.byteLength / 1e6).toFixed(2)} MB, ${triangles} triangles, ${meshes} meshes`,
);
