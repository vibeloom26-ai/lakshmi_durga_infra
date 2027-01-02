export type WalkLeg = {
  /**
   * Where the next picture sits inside this one: left, top and size, as fractions.
   * It reaches past the edges when the camera turns or shifts.
   */
  next: [number, number, number];
  /** Share of the scroll distance. */
  weight: number;
  /** The lift doors slide apart instead of the camera moving. */
  lift?: boolean;
  /**
   * Upright screens show only a slice of each picture. Where to centre it at the start and
   * end of the leg, as a fraction of the width, in place of the middle.
   */
  focus?: [number, number];
};

export type WalkScene = { src: string; room: number; name: string };

/** The camera's window on scene i at t (0 to 1): the whole picture, then the next one's place. */
export function walkView([left, top, size]: WalkLeg["next"], t: number) {
  const zoom = Math.pow(size, t);
  // Zooming at an even pace; a pure turn has no zoom to follow.
  const along = Math.abs(1 - size) < 1e-3 ? t : (1 - zoom) / (1 - size);
  return [left * along, top * along, zoom] as const;
}

/** Filmed movement between two pictures, as stills cut from the clip at an even pace. */
export type WalkClip = {
  name: string;
  from: string;
  to: string;
  frames: number;
  /** Where the clip cuts to another view after this still: turn sideways to it instead. */
  turnAfter?: number;
  /**
   * Stills first to last hold what matters off to one side, say a doorway beside a wall
   * that fills the middle. Upright screens look towards x (0 to 1) there, easing over
   * `ease` stills either side.
   */
  upright?: { first: number; last: number; x: number; ease: number };
};

/** Where an upright screen centres still k of a clip (0 is the picture it starts from). */
export function uprightFocus({ upright }: WalkClip, k: number) {
  if (!upright) return 0.5;
  const { first, last, x, ease } = upright;
  const away = k < first ? first - k : k > last ? k - last : 0;
  const share = Math.max(0, 1 - away / (ease + 1));
  return 0.5 + (x - 0.5) * share * share * (3 - 2 * share);
}

/** Puts filmed movement between the pictures it joins, in place of the legs it covers. */
export function withClips(pictures: WalkScene[], moves: WalkLeg[], clips: WalkClip[], folder: string) {
  const at = (file: string) => pictures.findIndex(({ src }) => src.endsWith(`/${file}.webp`));
  const scenes: WalkScene[] = [];
  const legs: WalkLeg[] = [];
  for (let i = 0; i < pictures.length; i++) {
    scenes.push(pictures[i]!);
    const clip = clips.find(({ from }) => at(from) === i);
    if (!clip) {
      if (moves[i]) legs.push(moves[i]!);
      continue;
    }
    const end = at(clip.to);
    const distance = moves.slice(i, end).reduce((sum, { weight }) => sum + weight, 0);
    const weight = Math.max(0.8, distance) / (clip.frames + 1);
    // Leg k goes from still k - 1 to still k; only clips that ask for it get a focus.
    const focus = (k: number): Pick<WalkLeg, "focus"> =>
      clip.upright ? { focus: [uprightFocus(clip, k - 1), uprightFocus(clip, k)] } : {};
    for (let k = 1; k <= clip.frames; k++) {
      const { room, name } = pictures[i + Math.round((k / (clip.frames + 1)) * (end - i))]!;
      scenes.push({ src: `${folder}/${clip.name}/${k}.webp`, room, name });
      // The clip itself moves, so the camera's window stays put.
      legs.push(
        k - 1 === clip.turnAfter
          ? { next: [0.8, 0, 1], weight: 0.5 }
          : { next: [0, 0, 1], weight, ...focus(k) },
      );
    }
    legs.push({ next: [0, 0, 1], weight, ...focus(clip.frames + 1) });
    i = end - 1;
  }
  return { scenes, legs };
}

/** A scroll-driven walk through still pictures, shared by both kinds of space. */
export function createWalkRoute(route: {
  id: string;
  /** Finishes the pictures' alt text: "Kitchen of ...". */
  place: string;
  rooms: readonly string[];
  scenes: WalkScene[];
  legs: WalkLeg[];
  /**
   * How far each detail still shifts between neighbouring pictures once they are lined
   * up: for every leg, a width x height grid of x, y in 1/65536ths of the next picture
   * (scripts/measure-walk-motion.py). Without it the pictures only fade.
   */
  motion?: { src: string; width: number; height: number };
}) {
  const { legs } = route;
  const total = legs.reduce((sum, leg) => sum + leg.weight, 0);
  return {
    ...route,
    /** Which leg a scroll position (0 to 1) falls in, and how far along that leg it is. */
    at(progress: number) {
      if (progress >= 1) return { leg: legs.length - 1, t: 1 };
      let left = Math.min(1, Math.max(0, progress)) * total;
      for (let leg = 0; leg < legs.length; leg++) {
        const { weight } = legs[leg]!;
        if (left <= weight || leg === legs.length - 1) return { leg, t: Math.min(1, left / weight) };
        left -= weight;
      }
      return { leg: 0, t: 0 };
    },
    /** Scroll distance of the walk, beyond the screen it is pinned to. */
    travel: `${Math.round(total * 105)}svh`,
  };
}

export type WalkRoute = ReturnType<typeof createWalkRoute>;
