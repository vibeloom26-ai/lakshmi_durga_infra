export type Point3 = [number, number, number];
export type BuildingKind = "commercial" | "residential";

export const buildings: Record<
  BuildingKind,
  { label: string; src: string; still: string; camera: Point3; target: Point3; reach: number }
> = {
  commercial: {
    label: "Commercial",
    src: "/models/commercial-building.glb",
    still: "/walkthrough/repair/0.webp",
    camera: [17, 9, 29],
    target: [0, 0, 0],
    reach: 12.5,
  },
  residential: {
    label: "Residential",
    src: "/models/residential-building.glb",
    still: "/walkthrough/residential/01-exterior.webp",
    camera: [21, 12, 40],
    target: [0, 6.5, 2],
    reach: 15,
  },
};

/** Floor of the furnished apartment in residential-building.glb (storey 2). */
const FLOOR = 6.6;
export const planView = {
  camera: [0.5, FLOOR + 29, 11] as Point3,
  target: [0.5, FLOOR, 0.6] as Point3,
  reach: 11,
};

const room = (name: string, x: number, z: number) => ({
  name,
  target: [x, FLOOR + 0.6, z] as Point3,
  camera: [x, FLOOR + 9.5, z + 6.5] as Point3,
});
// Illustrative layout, drawn in scripts/build-residence-model.mjs.
export const planRooms = [
  room("Living room", 3.4, 4.4),
  room("Dining", -3.3, 5.6),
  room("Kitchen", -4.8, 1.9),
  room("Lift lobby", -1.2, -5.6),
  room("Staircase", -4.6, -1.6),
  room("Bedroom", 3.8, -5.6),
  room("Balcony", 4.5, 9.8),
];
