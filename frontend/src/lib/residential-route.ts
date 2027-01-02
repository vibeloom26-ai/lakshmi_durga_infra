import clips from "./residential-clips.json";
import { createWalkRoute, withClips, type WalkLeg } from "./walk-route";

export const residentialRooms = [
  "Arrival",
  "Entrance gate",
  "Courtyard",
  "Lift lobby",
  "Living room",
  "Dining",
  "Kitchen",
  "Staircase",
  "Bedroom",
  "Balcony",
] as const;

const scene = (file: string, room: number) => ({
  src: `/walkthrough/residential/${file}.webp`,
  room,
  name: residentialRooms[room]!,
});

/** The pictures in walking order, each with the room it belongs to. */
export const residentialScenes = [
  scene("01-exterior", 0),
  scene("02-street-approach", 0),
  scene("03-pavement-turn", 0),
  scene("04-front-gate", 1),
  scene("04b-in-gateway", 1),
  scene("04c-clear-courtyard", 2),
  scene("05-courtyard-turn", 2),
  scene("05b-building-entrance", 2),
  scene("06-inside-gate", 2),
  scene("07-glass-doorway", 3),
  scene("08-lift-lobby", 3),
  scene("09-approach-elevator", 3),
  scene("10-enter-cabin", 3),
  scene("11-cabin-right-turn", 3),
  scene("12-closed-lift-doors", 3),
  scene("13-penthouse-doors-open", 4),
  scene("14-penthouse-threshold", 4),
  scene("15-living-room", 4),
  scene("16-turn-toward-dining", 4),
  scene("17-dining-approach", 5),
  scene("18-dining", 5),
  scene("19-turn-toward-kitchen", 5),
  scene("20-kitchen-threshold", 6),
  scene("21-kitchen", 6),
  scene("22-return-toward-stairs", 6),
  scene("23-through-living-room", 7),
  scene("24-staircase", 7),
  scene("25-stair-foot", 7),
  scene("26-ascending-stairs", 7),
  scene("27-upper-landing", 8),
  scene("28-master-bedroom", 8),
  scene("29-turn-toward-balcony", 8),
  scene("30-balcony-threshold", 9),
  scene("31-balcony", 9),
];

const leg = (left: number, top: number, size: number, weight: number): WalkLeg => ({
  next: [left, top, size],
  weight,
});

// Measured by matching details between neighbouring pictures; legs[i] goes from
// scene i to scene i + 1. The weight follows how far the
// camera moves, so it keeps an even pace. Measure again if a picture is replaced, then run
// scripts/measure-walk-motion.py.
export const residentialLegs: WalkLeg[] = [
  leg(0.1, 0.52, 0.54, 0.8),
  leg(0.009, 0.261, 0.666, 0.6),
  // The street video ends at the gate picture, so this last step takes in the walk up to it.
  leg(0.021, 0.065, 0.863, 0.53),
  // Through the gateway and out under its ceiling, then across the clear courtyard and
  // round to the building's entrance: all three walked by clips.
  leg(0.167, 0.341, 0.672, 0.6),
  leg(0.008, 0.005, 0.987, 0.15),
  leg(0.111, 0.046, 0.878, 0.8),
  leg(0.287, 0.044, 0.915, 0.8),
  leg(0.208, 0.236, 0.588, 0.55),
  leg(0.113, 0.133, 0.776, 0.32),
  leg(0.069, 0.083, 0.867, 0.24),
  leg(0.171, 0.184, 0.655, 0.45),
  leg(0.31, 0.263, 0.379, 0.8),
  leg(0.47, 0, 1, 0.55),
  leg(0.467, 0, 1, 0.55),
  { next: [0, 0, 1], weight: 0.9, lift: true },
  leg(0.193, 0.254, 0.633, 0.53),
  leg(0.046, -0.03, 0.913, 0.24),
  leg(0.17, 0.007, 1.082, 0.37),
  leg(0.466, 0.172, 0.687, 0.7),
  leg(0.119, 0.123, 0.826, 0.3),
  leg(-0.136, 0.111, 0.752, 0.58),
  leg(-0.112, 0.185, 0.642, 0.73),
  leg(0.019, 0.046, 0.882, 0.24),
  leg(-0.255, 0.088, 0.813, 0.6),
  leg(-0.226, 0.1, 0.813, 0.57),
  leg(0.023, 0.098, 0.758, 0.42),
  leg(-0.035, 0.018, 1.025, 0.24),
  leg(0.299, -0.024, 0.741, 0.56),
  leg(0.395, 0.063, 0.37, 0.8),
  leg(0.261, 0.256, 0.492, 0.67),
  leg(0.382, -0.083, 1.058, 0.54),
  leg(0.124, 0.151, 0.653, 0.49),
  leg(0.023, -0.068, 1.073, 0.24),
];

export const residentialRoute = createWalkRoute({
  id: "residential",
  place: "a contemporary home at dusk",
  rooms: residentialRooms,
  ...withClips(residentialScenes, residentialLegs, clips, "/walkthrough/residential"),
  motion: { src: "/walkthrough/residential/motion.bin", width: 96, height: 54 },
});
