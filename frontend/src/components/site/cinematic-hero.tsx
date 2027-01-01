import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { EASE, RollingText, scrollToY } from "@/components/motion";
import { ManagedImage } from "./managed-image";
import { photoUrl } from "@/lib/platform/catalogue";
import { useLiveCatalogue } from "@/lib/platform/live-catalogue";
import { useLiveServices } from "@/lib/platform/live-services";
import { productEnquiry } from "./products";
import commercialRoute from "@/lib/commercial-route.json";
import reviewedClips from "@/lib/commercial-review.json";
import videoSegments from "@/lib/commercial-segments.json";
import sharpness from "@/lib/commercial-sharpness.json";
import pace from "@/lib/commercial-pace.json";
import { residentialRoute } from "@/lib/residential-route";
import { FrameSkipped, WalkthroughDecoder, type VideoSegment } from "@/lib/walkthrough-video";

const PhotoWalk = lazy(() => import("./photo-walk"));

type Vertex = [number, number];

type Point = [progress: number, vertices: Vertex[]];

// Measurements from the half-size local test frames, stored in source space.
function quad(
  frame: number,
  left: number,
  top: number,
  right: number,
  bottom: number,
  inset = 0,
): Point {
  return [
    frame / 120,
    [
      [left / 512, top / 296],
      [right / 512, top / 296],
      [(right - inset) / 512, bottom / 296],
      [(left + inset) / 512, bottom / 296],
    ],
  ];
}
type Marker = {
  id: string;
  experience: string;
  kind: "product" | "service";
  slug: string;
  label: string;
  track: Point[];
  hidden: [number, number][];
};
type Sequence = {
  segments?: VideoSegment[];
  count: number;
  url: (frame: number) => string;
  markers: Marker[];
  // Set when the media is already cropped to a panned portrait window.
  portraitWidth?: number;
  // Route frames, and the one after which the media holds an in-between per frame.
  route?: { last: number; fineFrom: number };
};
export type Walkthrough = {
  id: string;
  label: string;
  title: string;
  poster: string;
  chapters: [number, string][];
  desktop: Sequence;
  mobile?: Sequence;
  portrait?: Sequence;
  posterOnly?: boolean;
  durationSeconds?: number;
  // Times in the client route for each chapter in the shorter review edit.
  routeTimes?: number[];
};

// Advance only after visual inspection, never just because a job downloaded.
export const acceptedShots = 1;
const secondsAtAnchor = commercialRoute.map(anchor => anchor.time);
const totalSeconds = secondsAtAnchor[secondsAtAnchor.length - 1]!;

// Reviewed clips only. Downloading a new folder must never extend the preview.
export function entranceRepair(available: string[], mode: "repair" | "journey" | "inspection"): Walkthrough {
  const boundary = reviewedClips.findIndex(clip => clip.inspectionOnly);
  const clips = mode === "repair" ? reviewedClips.slice(0, 1)
    : mode === "journey" && boundary >= 0 ? reviewedClips.slice(0, boundary) : reviewedClips;
  const times = [0, secondsAtAnchor[1]!];
  const files = new Set(available);
  const frames: string[] = [];
  for (const clip of clips) {
    if (clip.chapter !== times.length) throw Error("Skipped walkthrough chapter");
    // The opening pose is already present at the end of the previous take.
    for (let i = frames.length ? 1 : 0; i <= clip.lastFrame; i++) {
      frames.push(`/walkthrough/${clip.folder}/${i}.webp`);
    }
    times.push((frames.length - 1) / 24);
  }
  const duration = times.at(-1)!;
  const route = { last: frames.length - 1, fineFrom: 288 };
  const mediaCount = videoSegments.at(-1)!.start + videoSegments.at(-1)!.count;
  const complete = true;
  const markers = forecourtSurfaces(duration);
  if (clips.length > 1) {
    // Front pane of the fixed meeting suite, measured on the 360 x 203 review.
    // Skip the planter/foliage on its left and the receding glass wall on its right.
    const pane = (i: number, x: number, y: number, right: number, bottom: number): Point =>
      [(288 + i) / (frames.length - 1), [
        [x/360, y/203], [right/360, y/203],
        [right/360, bottom/203], [x/360, bottom/203],
      ]];
    const track = [
      pane(0, 137, 79, 156, 131), pane(8, 136, 79, 155, 131),
      pane(16, 134, 79, 154, 132), pane(24, 132, 78, 154, 132),
      pane(32, 135, 78, 158, 133), pane(40, 147, 76, 169, 134),
      pane(48, 161, 75, 185, 138), pane(56, 178, 71, 201, 139),
      pane(64, 191, 69, 216, 141), pane(68, 196, 69, 220, 141),
    ];
    if (clips.length > 2) {
      // Continue on the same front pane until its near corner passes the lens.
      const offset = clips[1]!.lastFrame;
      track.push(
        pane(offset+8, 190, 70, 215, 141), pane(offset+16, 179, 69, 206, 144),
        pane(offset+24, 156, 66, 190, 146), pane(offset+32, 136, 60, 173, 150),
        pane(offset+40, 108, 47, 156, 152), pane(offset+48, 74, 45, 137, 165),
        pane(offset+56, 42, 39, 118, 173), pane(offset+64, 5, 36, 94, 182),
        pane(offset+72, 0, 24, 70, 189), pane(offset+80, 0, 19, 45, 192),
        pane(offset+88, 0, 17, 20, 194),
      );
    }
    markers.push({
      id: "reception-glass", experience: "showroom", kind: "service",
      slug: "toughened-glass", label: "Toughened Glass & Partitions", hidden: [],
      track,
    });
  }
  if (mode === "inspection") {
    const addSurface = (
      id: string,
      kind: Marker["kind"],
      slug: string,
      label: string,
      offset: number,
      keys: [number, Vertex[]][],
    ) => {
      markers.push({
        id, kind, slug, label, experience: "showroom", hidden: [],
        track: keys.map(([frame, corners]) => [
          (offset + frame) / (frames.length - 1),
          corners.map(([x, y]) => [x / 240, y / 135]),
        ]),
      });
    };
    // Vertices measured on the approved 240 × 135 frame contact sheet.
    addSurface("corridor-rafters", "product", "rafters-ceilings", "Rafters & ceilings", 452, [
      [0, [[62, 1], [163, 1], [126, 48], [98, 48]]],
      [12, [[65, 1], [163, 1], [124, 47], [101, 47]]],
      [24, [[65, 1], [168, 1], [123, 49], [103, 49]]],
      [36, [[44, 1], [167, 1], [121, 50], [102, 50]]],
    ]);
    addSurface("workspace-desks", "service", "modular-workstations", "Modular Workstations", 548, [
      [0, [[120, 87], [190, 84], [190, 105], [171, 105], [169, 128], [138, 116]]],
      [12, [[92, 86], [168, 83], [168, 100], [151, 100], [148, 128], [113, 116]]],
    ]);
    addSurface("executive-green-wall", "product", "vertical-garden", "Vertical garden", 860, [
      [36, [[2, 8], [28, 7], [30, 100], [2, 112]]],
      [48, [[2, 8], [72, 16], [73, 101], [2, 111]]],
    ]);
  }
  return {
    id: "showroom",
    durationSeconds: duration,
    title: "Commercial spaces",
    label: "Lakshmi Durga Infrastructure",
    poster: complete ? frames[0]! : "/walkthrough/storyboard/1.png",
    posterOnly: !complete,
    chapters: times.map((time, i) => [time / duration, commercialRoute[i]!.name]),
    routeTimes: secondsAtAnchor.slice(0, times.length),
    desktop: {
      segments: videoSegments.map(s => ({ ...s, light: s.src.replace("desktop-", "light-") })),
      count: mediaCount, route,
      url: frame => frames[frame]!.replace(/shot-([5-8])\//, "desktop-$1/"),
      markers,
    },
    mobile: {
      count: mediaCount, route, url: frame => frames[frame]!, markers,
      segments: videoSegments.map(s => ({
        ...s,
        // Mobile is a separate, lighter 720p rendition of the same upscaled frames
        // (scripts/build-walkthrough.py).
        src: s.src.replace("desktop-", "mobile-"),
      })),
    },
    // Upright phones only show a slice of the wide frame, so they get that slice
    // at twice the detail, panned like frameShowroom().
    portrait: {
      count: mediaCount, route, url: frame => frames[frame]!, markers,
      portraitWidth: 1008 / 2560,
      segments: videoSegments.map(s => ({
        ...s,
        src: s.src.replace("desktop-", "portrait-"),
      })),
    },
  };
}

export function showroomTour(available: string[], shots = acceptedShots): Walkthrough {
  if (shots < 1 || shots > acceptedShots) throw Error("Unreviewed walkthrough segment");
  const files = new Set(available);
  const duration = secondsAtAnchor[shots]!;
  const frames: string[] = [];
  let complete = true;
  for (let leg = 1; leg <= shots; leg++) {
    const folder = commercialRoute[leg]!.folder;
    const intervals = (secondsAtAnchor[leg]! - secondsAtAnchor[leg - 1]!) * 24;
    // The next take starts with the preceding take's final pose.
    for (let sample = leg === 1 ? 0 : 1; sample <= intervals; sample++) {
      const path = `/walkthrough/${folder}/${sample}.webp`;
      if (!files.has(path)) complete = false;
      frames.push(path);
    }
  }
  return {
    id: "showroom",
    durationSeconds: duration,
    title: "Commercial spaces",
    label: "Lakshmi Durga Infrastructure",
    poster: "/walkthrough/storyboard/1.png",
    posterOnly: !complete,
    chapters: secondsAtAnchor.slice(0, shots + 1).map((time, i) =>
      [time / duration, commercialRoute[i]!.name]),
    desktop: { count: frames.length, url: frame => frames[frame]!, markers: forecourtSurfaces(duration) },
  };
}

// Measured inside the glass and soffit edges on the nine 360 × 203
// samples of the approved approach. End tracking before a surface exits.
export function forecourtSurfaces(duration: number): Marker[] {
  function patch(second: number, x: number, y: number, right: number, bottom: number, inset = 0): Point {
    return [second / duration, [
      [x / 360, y / 203], [right / 360, y / 203],
      [(right - inset) / 360, bottom / 203], [(x + inset) / 360, bottom / 203],
    ]];
  }
  return [
    {
      id: "east-glazing", experience: "showroom", kind: "service",
      slug: "glass-elevation", label: "Glass Elevation Systems", hidden: [],
      track: [
        patch(0, 244, 47, 321, 96), patch(1, 248, 45, 324, 94),
        patch(2, 254, 34, 342, 87), patch(3, 262, 21, 352, 86),
        patch(4, 274, 5, 358, 77), patch(5, 293, 3, 358, 68),
        patch(6, 318, 3, 358, 52),
      ],
    },
    {
      id: "entry-soffit", experience: "showroom", kind: "service",
      slug: "portico-ceilings", label: "Portico Ceilings", hidden: [],
      track: [
        patch(0, 133, 122, 223, 138, 9), patch(1, 130, 121, 226, 136, 10),
        patch(2, 125, 119, 233, 135, 11), patch(3, 118, 115, 240, 133, 13),
        patch(4, 107, 109, 250, 129, 16), patch(5, 96, 99, 263, 122, 19),
        patch(6, 80, 84, 280, 113, 25), patch(7, 62, 65, 299, 100, 31),
        patch(8, 42, 36, 318, 81, 35),
      ],
    },
  ];
}

const legs = ["approach", "entrance", "corridor", "workspace"];
// 121 samples per take. Adjacent takes share their boundary image.
const stride = 120;
const lastFrame = legs.length * stride;
export const entranceReview: Walkthrough = {
  id: "entrance-review",
  label: "Commercial walkthrough",
  title: "Forecourt to workspace",
  poster: "/walkthrough/approach/0.jpg",
  chapters: [
    [0, "Forecourt"],
    [84 / lastFrame, "Approach"],
    [120 / lastFrame, "Landing"],
    [144 / lastFrame, "Door opening"],
    [192 / lastFrame, "Threshold"],
    [229 / lastFrame, "Reception"],
    [270 / lastFrame, "Right turn"],
    [330 / lastFrame, "Corridor"],
    [425 / lastFrame, "Workspace"],
  ],
  desktop: {
    count: lastFrame + 1,
    url(frame) {
      const leg = Math.max(0, Math.ceil(frame / stride) - 1);
      return "/walkthrough/" + legs[leg] + "/" + (frame - leg * stride) + ".jpg";
    },
    markers: [],
  },
};

// Region vertices measured on 320 x 180 contact sheets. Do not extend
// them beyond the frames where the finish can be identified.
function region(frame: number, x: number, y: number, r: number, b: number, inset = 0): Point {
  return [
    frame / lastFrame,
    [
      [x / 320, y / 180],
      [r / 320, y / 180],
      [(r - inset) / 320, b / 180],
      [(x + inset) / 320, b / 180],
    ],
  ];
}

const route = ["approach", "lobby", "turn", "arrival"];
export const commercialWalk: Walkthrough = {
  ...entranceReview,
  chapters: [
    [0, "Forecourt"],
    [0.2, "Canopy"],
    [0.3, "Entrance"],
    [0.46, "Reception"],
    [0.52, "Right turn"],
    [0.75, "Workspace entrance"],
    [0.9, "Workspace"],
  ],
  desktop: {
    count: lastFrame + 1,
    url(frame) {
      const leg = Math.max(0, Math.ceil(frame / stride) - 1);
      return "/walkthrough/" + route[leg] + "/" + (frame - leg * stride) + ".jpg";
    },
    markers: [
      {
        id: "facade",
        experience: "entrance-review",
        kind: "service",
        slug: "glass-elevation",
        label: "Glass elevation",
        hidden: [],
        track: [
          region(0, 34, 35, 119, 119),
          region(12, 22, 26, 116, 120),
          region(24, 9, 15, 111, 123),
          region(36, 1, 4, 105, 126),
          region(48, 1, 2, 96, 110),
          region(60, 1, 2, 87, 94),
          region(72, 1, 2, 66, 70),
        ],
      },
      {
        id: "soffit",
        experience: "entrance-review",
        kind: "service",
        slug: "portico-ceilings",
        label: "Portico",
        hidden: [],
        track: [
          region(96, 65, 65, 255, 81, 28),
          region(108, 44, 36, 276, 67, 36),
          region(120, 26, 14, 294, 63, 46),
          region(135, 18, 4, 302, 55, 44),
          region(150, 8, 2, 312, 39, 35),
          region(165, 4, 1, 316, 13, 15),
        ],
      },
      {
        id: "desks",
        experience: "entrance-review",
        kind: "service",
        slug: "modular-workstations",
        label: "Workstations",
        hidden: [],
        track: [
          region(435, 135, 95, 150, 116),
          region(450, 113, 99, 143, 125),
          region(465, 83, 104, 138, 138),
          region(480, 58, 109, 132, 153),
        ],
      },
    ],
  },
};

export const fixture: Walkthrough = {
  id: "local-test",
  label: "Commercial · Residential test footage only",
  title: "The entrance approach",
  poster: "/walkthrough/master.jpg",
  chapters: [
    [0, "Approach"],
    [0.42, "Canopy"],
    [0.72, "Doorway"],
  ],
  desktop: {
    count: 121,
    url: (frame) => "/walkthrough/" + frame + ".jpg",
    markers: [
      {
        id: "door-test",
        kind: "product",
        experience: "local-test",
        label: "Demo link",
        slug: "profile-doors",
        track: [
          quad(0, 193, 75, 225, 181),
          quad(15, 189, 71, 222, 183),
          quad(30, 184, 64, 220, 187),
          quad(50, 174, 51, 215, 193),
          quad(70, 159, 31, 206, 202),
          quad(90, 135, 3, 194, 217),
          quad(105, 107, 0, 180, 234),
          quad(120, 61, 0, 158, 264),
        ],
        hidden: [],
      },
      {
        id: "portico-test",
        experience: "local-test",
        kind: "service",
        slug: "portico-ceilings",
        label: "Demo service",
        track: [
          quad(0, 193, 40, 356, 71, 14),
          quad(15, 176, 29, 360, 67, 17),
          quad(30, 171, 18, 370, 60, 19),
          quad(50, 151, 1, 387, 47, 24),
          quad(70, 140, 0, 408, 27, 16),
          quad(86, 140, 0, 406, 5, 5),
        ],
        hidden: [],
      },
    ],
  },
};

// Portrait centres in source coordinates, keyed to the approved storyboard.
const portraitCentres = [
  [0, .5], [8, .5], [12, .5], [14.3, .3], [16, .287], [23, .49], [30, .54],
  [33, .5], [39, .52], [42, .42], [44, .34], [46.5, .62], [49, .52],
  [53, .5], [59, .51], [63, .5], [68, .54],
] as const;

function routeTime(tour: Walkthrough, progress: number) {
  if (!tour.routeTimes) return progress * (tour.durationSeconds ?? totalSeconds);
  const end = tour.chapters.findIndex(([position]) => position >= progress);
  if (end < 1) return end === 0 ? 0 : tour.routeTimes.at(-1)!;
  const start = tour.chapters[end - 1]![0];
  const fraction = (progress - start) / (tour.chapters[end]![0] - start);
  const before = tour.routeTimes[end - 1]!;
  return before + (tour.routeTimes[end]! - before) * fraction;
}

// Fast camera moves are given more scrolling, so they play slower.
function pacedProgress(scrolled: number) {
  let low = 0, high = pace.at.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (pace.at[middle]! <= scrolled) low = middle;
    else high = middle;
  }
  const from = pace.at[low]!, to = pace.at[high]!;
  return (low + Math.min(1, Math.max(0, (scrolled - from) / (to - from)))) / (pace.at.length - 1);
}

// Fast camera moves carry motion blur. When scrolling stops on a soft frame, carry
// on in the same direction to a clearly sharper one, at most half a second away.
function sharpRest(frame: number, heading: number) {
  let best = frame;
  const score = (at: number) => sharpness[at]! / (1 + 0.03 * Math.abs(at - frame));
  for (let step = 1; step <= 12; step++) {
    const at = frame + heading * step;
    if (at < 0 || at >= sharpness.length) break;
    if (score(at) > score(best)) best = at;
  }
  return sharpness[best]! > sharpness[frame]! * 1.25 ? best : frame;
}

function portraitCentre(seconds: number) {
  const i = portraitCentres.findIndex(([time]) => time >= seconds);
  const [start, x] = portraitCentres[Math.max(0, i - 1)]!;
  const [end, y] = portraitCentres[i]!;
  const t = end === start ? 0 : (seconds - start) / (end - start);
  return x + (y - x) * t * t * (3 - 2 * t);
}

function frameShowroom(canvas: HTMLCanvasElement, seconds: number, cropped: boolean) {
  const centre = portraitCentre(seconds);
  const { clientWidth, clientHeight } = canvas.parentElement!;
  const visible = clientWidth * canvas.height / (clientHeight * canvas.width);
  const fraction = cropped || clientWidth >= clientHeight || visible >= 1
    ? .5
    : Math.min(1, Math.max(0, (centre - visible / 2) / (1 - visible)));
  canvas.style.objectPosition = `${fraction * 100}% 50%`;
}

export function CinematicHero({ tour, headline }: { tour: Walkthrough; headline?: string }) {
  const { products } = useLiveCatalogue();
  const root = useRef<HTMLElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<Marker>();
  const browse = useRef<HTMLButtonElement>(null);
  const { services, waiting, unavailable } = useLiveServices();
  const [view, setView] = useState({ progress: 0, sequence: tour.desktop, ready: false });
  const [fallback, setFallback] = useState(Boolean(tour.posterOnly));
  const published = waiting || unavailable ? [] : services.filter((s) => s.published);
  const product = selected?.kind === "product" && products.find((p) => p[0] === selected.slug);
  const service = selected?.kind === "service" && published.find((s) => s.slug === selected.slug);
  function nameOf(marker: Marker) {
    if (marker.experience !== tour.id) return;
    return marker.kind === "product"
      ? products.find((p) => p[0] === marker.slug)?.[1]
      : published.find((s) => s.slug === marker.slug)?.name;
  }
  const [space, setSpace] = useState<"commercial" | "residential">("commercial");
  const residential = space === "residential";
  const walk = residential ? residentialRoute : undefined;
  const [room, setRoom] = useState(0);
  function choose(kind: typeof space) {
    if (kind === space) return;
    // Each walk starts from its own front door.
    scrollToY(Math.round(root.current!.getBoundingClientRect().top + window.scrollY));
    setRoom(0);
    setSpace(kind);
  }
  function open(marker?: Marker) {
    setSelected(marker);
    const dialog = panel.current!;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector("button")?.focus({ preventScroll: true });
  }

  useEffect(() => {
    // A photo walk draws itself; do not decode video behind it.
    if (walk) return;
    const section = root.current!;
    const canvas = surface.current!;
    const context = canvas.getContext("2d", { alpha: false });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const small = matchMedia("(max-width: 760px)");
    const upright = matchMedia("(orientation: portrait)");
    let dispose = () => {};
    const stage = canvas.parentElement!;
    let layout: { width: number; height: number; distance: number; top: number } | undefined;
    let progress: number | undefined;
    let cropped = false;

    function measure() {
      const rect = section.getBoundingClientRect();
      const next = {
        width: stage.clientWidth,
        height: stage.clientHeight,
        distance: Math.max(1, section.offsetHeight - stage.clientHeight),
        top: Math.round(rect.top + window.scrollY),
      };
      if (!next.width || !next.height) return;
      const changed =
        layout &&
        (layout.width !== next.width ||
          layout.height !== next.height ||
          layout.distance !== next.distance ||
          layout.top !== next.top);
      layout = next;
      if (changed) {
        // Only anchor the sticky journey, never pull visitors back from another section.
        if (progress !== undefined) {
          window.scrollTo({ top: next.top + progress * next.distance, behavior: "instant" });
        }
        // Reproject even when paused inside the modal or the frame is already cached.
        if (tour.id === "showroom" && canvas.dataset["pose"])
          frameShowroom(canvas, routeTime(tour, Number(canvas.dataset["pose"])), cropped);
        setView((current) => ({ ...current }));
      }
      return next;
    }

    function start(preserve = false) {
      dispose();
      if (!preserve) {
        layout = undefined;
        progress = undefined;
        setView({ progress: 0, sequence: tour.desktop, ready: false });
      }
      setFallback(Boolean(tour.posterOnly || reduced.matches || !context));
      if (tour.posterOnly || reduced.matches || !context) return;
      const compact = (upright.matches && tour.portrait) || tour.mobile;
      const sequence = small.matches && compact ? compact : tour.desktop;
      cropped = Boolean(sequence.portraitWidth);
      const last = sequence.count - 1;
      const { last: routeLast, fineFrom } = sequence.route ?? { last, fineFrom: last };
      const mediaAt = (at: number) => {
        const frame = at * routeLast;
        return Math.min(last, Math.round(frame <= fineFrom ? frame : 2 * frame - fineFrom));
      };
      const progressOf = (index: number) =>
        (index <= fineFrom ? index : (index + fineFrom) / 2) / routeLast;
      const paced = (at: number) => (sequence.route ? pacedProgress(at) : at);
      let radius = small.matches ? 12 : 20;
      const cache = new Map<number, HTMLImageElement | ImageBitmap>();
      const decoder = sequence.segments ? new WalkthroughDecoder(sequence.segments, (from, to) => {
        for (const [index, image] of cache) {
          if (index < from || index >= to) continue;
          if (image instanceof ImageBitmap) image.close();
          cache.delete(index);
        }
        if (painted >= from && painted < to) painted = -1;
        schedule();
      }) : undefined;
      let disposed = false;
      let target = 0;
      let landing = 0;
      let painted = -1;
      let direction = 1;
      let scheduled = 0;
      let pending = 0;
      let pose: number | undefined;
      let updatedAt: number | undefined;
      let speed = 0;
      let idle: ReturnType<typeof setTimeout> | undefined;
      let rest: number | undefined;
      let heading = 1;
      let scrolledTo = window.scrollY;
      const loading = new Set<number>();
      function retain(index: number) {
        return index === landing || Math.abs(index - target) <= radius ||
          (tour.id === "showroom" && index === last && landing >= last * 0.8);
      }
      function request(index: number) {
        // The frame to land on never queues behind frames waiting for another clip.
        const free = pending < (decoder?.slots ?? 3) || (index === landing && decoder?.slots === 12);
        if (!free || index < 0 || index > last || cache.has(index) || loading.has(index))
          return;
        pending++;
        loading.add(index);
        if (decoder) {
          decoder.frame(index).then(image => {
            if (disposed) image.close();
            else cache.set(index, image);
          }).catch((error) => {
            if (!disposed && index === target && !(error instanceof FrameSkipped)) {
              setFallback(true);
              dispose();
            }
          }).finally(() => {
            pending--;
            loading.delete(index);
            if (!disposed) schedule();
          });
          return;
        }
        const image = new Image();
        image.fetchPriority = index === landing || index === target ? "high" : "low";
        image.src = tour.id === "showroom" && index === 0 ? tour.poster : sequence.url(index);
        image
          .decode()
          .then(() => {
            // Keep completed requests until the next paint can use them.
            // On a network connection the scroll target may already have moved.
            if (!disposed) cache.set(index, image);
          })
          .catch(() => {
            if (!disposed && index === target) {
              setFallback(true);
              dispose();
            }
          })
          .finally(() => {
            pending--;
            loading.delete(index);
            if (!disposed && (cache.has(index) || !cache.has(target))) schedule();
          });
      }
      function update() {
        scheduled = 0;
        if (disposed) return;
        const bounds = measure();
        if (!bounds || panel.current?.open) return;
        radius = small.matches ? 12 : 20;
        const offset = window.scrollY - bounds.top;
        let position = Math.max(0, Math.min(1, offset / bounds.distance));
        progress = offset >= 0 && offset <= bounds.distance ? position : undefined;
        position = paced(position);
        if (rest !== undefined) {
          // Hold the settled frame until scrolling passes it or turns back.
          if ((rest / routeLast - position) * heading > 0) position = rest / routeLast;
          else rest = undefined;
        }
        if (tour.id === "showroom") {
          const now = performance.now();
          // A pause is not elapsed motion: counting it would jump to the end at once.
          const elapsed = updatedAt === undefined ? 1 / 60 : Math.min(0.05, (now - updatedAt) / 1000);
          // Critically damped spring. Keeping its speed between wheel notches joins
          // them into one glide; touch already moves continuously, so it follows closer.
          const stiffness = small.matches ? 26 : 13;
          const gap = (pose ?? position) - position;
          const push = (speed + stiffness * gap) * elapsed;
          const decay = Math.exp(-stiffness * elapsed);
          speed = (speed - stiffness * push) * decay;
          pose = position + (gap + push) * decay;
          updatedAt = now;
          if (Math.abs(pose - position) * routeLast < 0.1 && Math.abs(speed) * routeLast < 1) {
            pose = position;
            speed = 0;
            updatedAt = undefined;
          }
          if (pose !== position) schedule();
        }
        // Decode the final scroll destination while the eased pose catches up.
        const before = landing;
        landing = mediaAt(position);
        if (landing !== before || painted < 0) decoder?.look(landing);
        const next = mediaAt(pose ?? position);
        if (next !== target) direction = Math.sign(next - target);
        target = next;
        request(landing);
        request(target);
        // Keep the last pose ready as the sticky stage approaches its handoff.
        if (tour.id === "showroom" && landing >= last * 0.8 && pending < 2)
          request(last);
        // Reserve a decoder for new input and skip speculative frames during jumps.
        const spare = (decoder?.slots ?? 3) - 1;
        for (let step = 1; step <= radius && pending < spare; step++) {
          request(target + direction * step);
          if (step === 1 && pending < spare) request(target - direction * step);
        }
        let frame = target;
        if (!cache.has(target)) {
          // During rapid scrubbing only advance toward the target, never past it.
          frame = painted;
          for (const index of cache.keys()) {
            if ((index - frame) * direction > 0 && (target - index) * direction >= 0) frame = index;
          }
        }
        const image = cache.get(frame);
        if (!image || painted === frame) return;
        const width = image instanceof HTMLImageElement ? image.naturalWidth : image.width;
        const height = image instanceof HTMLImageElement ? image.naturalHeight : image.height;
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        context!.drawImage(image, 0, 0);
        if (tour.id === "showroom") {
          canvas.dataset["pose"] = String(progressOf(frame));
          frameShowroom(canvas, routeTime(tour, progressOf(frame)), cropped);
        }
        painted = frame;
        for (const index of cache.keys())
          if (index !== painted && !retain(index)) {
            const old = cache.get(index);
            if (old instanceof ImageBitmap) old.close();
            cache.delete(index);
          }
        setView({ progress: progressOf(frame), sequence, ready: true });
      }
      function schedule() {
        if (!scheduled && !disposed) scheduled = requestAnimationFrame(update);
      }
      const observer = new ResizeObserver(() => {
        measure();
        schedule();
      });
      observer.observe(stage);
      observer.observe(section);
      window.addEventListener("resize", schedule);
      const dialog = panel.current!;
      dialog.addEventListener("close", schedule);
      const scrolled = () => {
        const turn = Math.sign(window.scrollY - scrolledTo);
        scrolledTo = window.scrollY;
        if (turn && turn !== heading) {
          heading = turn;
          rest = undefined;
        }
        clearTimeout(idle);
        idle = setTimeout(() => {
          if (progress === undefined || !sequence.route || sharpness.length !== routeLast + 1) return;
          const from = Math.round(paced(progress) * routeLast);
          // Already holding a sharp frame further along.
          if (rest !== undefined && (rest - from) * heading > 0) return;
          rest = sharpRest(from, heading);
          schedule();
        }, 140);
        schedule();
      };
      window.addEventListener("scroll", scrolled, { passive: true });
      dispose = () => {
        disposed = true;
        observer.disconnect();
        window.removeEventListener("resize", schedule);
        cancelAnimationFrame(scheduled);
        clearTimeout(idle);
        window.removeEventListener("scroll", scrolled);
        dialog.removeEventListener("close", schedule);
        decoder?.dispose();
        for (const image of cache.values()) if (image instanceof ImageBitmap) image.close();
        cache.clear();
      };
      scrolled();
    }
    start();
    function switchMedia() {
      if ((tour.mobile || tour.portrait) && !reduced.matches) start(true);
    }
    const reset = () => start();
    small.addEventListener("change", switchMedia);
    upright.addEventListener("change", switchMedia);
    reduced.addEventListener("change", reset);
    return () => {
      dispose();
      small.removeEventListener("change", switchMedia);
      upright.removeEventListener("change", switchMedia);
      reduced.removeEventListener("change", reset);
    };
  }, [tour, walk]);

  // Chapter times mark arrival, so name the room being entered from halfway there.
  const chapter = tour.chapters
    .filter(([time], i) => (time + (tour.chapters[i - 1]?.[0] ?? time)) / 2 <= view.progress)
    .at(-1);
  const stageIndex = walk ? room : chapter ? tour.chapters.indexOf(chapter) : 0;
  const stageName = walk ? walk.rooms[room]! : (chapter?.[1] ?? "");
  const stageCount = walk ? walk.rooms.length : tour.chapters.length;
  const shownStage = useRef(stageIndex);
  const stageDirection = stageIndex >= shownStage.current ? 1 : -1;
  useEffect(() => {
    shownStage.current = stageIndex;
  }, [stageIndex]);
  const pad = (n: number) => String(n).padStart(2, "0");
  const title =
    space === "residential" ? "Residential spaces" : headline ? headline : fallback ? "Commercial spaces" : tour.title;
  return (
    <section ref={root} className="walk" data-tour={tour.id} data-static={fallback && !walk}
      style={walk ? { height: `calc(100svh + ${walk.travel})` } : tour.durationSeconds && !fallback ? {
        height: `calc(100svh + var(--tour-travel) * ${(tour.routeTimes?.at(-1) ?? tour.durationSeconds) / totalSeconds} * ${tour.desktop.route ? pace.stretch : 1})`,
      } : undefined}>
      <div className="walk-stage">
        {walk && (
          <Suspense key={walk.id} fallback={<img className="home-walk-still" src={walk.scenes[0]!.src} alt="" />}>
            <PhotoWalk route={walk} section={root} onStage={setRoom} />
          </Suspense>
        )}
        {!walk && <img
          src={tour.poster}
          hidden={tour.id === "showroom" && view.ready && !fallback}
          alt={
            tour.id === "entrance-review" || tour.id === "showroom"
              ? "Glazed commercial building viewed from the forecourt"
              : "Commercial building with reflective blue glazing and illuminated entrance"
          }
        />}
        <canvas ref={surface} hidden={Boolean(walk) || fallback || !view.ready} aria-hidden="true" />
        <div className="walk-toggle" role="group" aria-label="Type of space">
          {(["commercial", "residential"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={space === kind}
              onClick={() => choose(kind)}
            >
              {space === kind && (
                <motion.span
                  layoutId="walk-toggle-pill"
                  className="walk-toggle-pill"
                  transition={{ type: "spring", stiffness: 320, damping: 30 }}
                />
              )}
              <span>{kind === "commercial" ? "Commercial" : "Residential"}</span>
            </button>
          ))}
        </div>
        {/* Everything over the picture sits in one column at the bottom left, so nothing
            overlaps and the upper frame (where the reception wall sign is) stays clear. */}
        <div className="walk-dock">
        <div className="walk-copy">
          {/* The title holds still for the whole walkthrough; only the space toggle swaps it. */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.h1
              key={title}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.6, ease: EASE } }}
              exit={{ opacity: 0, transition: { duration: 0.3, ease: EASE } }}
            >
              {title}
            </motion.h1>
          </AnimatePresence>
        </div>
        <div className="walk-nav">
          {(walk || !fallback) &&
            (walk || view.ready ? (
              <>
                <span className="walk-stage-label">
                  <RollingText
                    className="walk-stage-number"
                    value={pad(stageIndex + 1)}
                    direction={stageDirection}
                  />
                  <span className="walk-stage-total">/ {pad(stageCount)}</span>
                  <RollingText
                    className="walk-stage-name"
                    value={stageName}
                    direction={stageDirection}
                  />
                </span>
              </>
            ) : (
              <span className="walk-stage-label" role="status">
                Loading walkthrough…
              </span>
            ))}
          <button ref={browse} aria-haspopup="dialog" onClick={() => open()}>
            Explore Materials
          </button>
          <a href="#products">Discover products ↓</a>
        </div>
        </div>
        <dialog
          ref={panel}
          aria-label={selected ? (nameOf(selected) ?? "Details") : "Explore Materials"}
          className="walk-panel"
          onClose={() => {
            setSelected(undefined);
            if (document.activeElement === document.body)
              browse.current?.focus({ preventScroll: true });
          }}
        >
          <button onClick={() => panel.current?.close()}>Close ×</button>
          {selected && <button onClick={() => open()}>Explore Materials</button>}
          {!selected ? (
            <>
              <h2>Explore Materials</h2>
              {!residential && tour.desktop.markers.map(
                (marker) =>
                  nameOf(marker) && (
                    <button key={marker.id} onClick={() => open(marker)}>
                      {marker.kind === "product" ? "Product" : "Service"} &middot; {nameOf(marker)}{" "}
                      &rarr;
                    </button>
                  ),
              )}
              <Link to="/products">Browse products &rarr;</Link>
            </>
          ) : service ? (
            <>
              {service.cover && <ManagedImage source={service.cover.path} alt={service.cover.alt} />}
              <h2>{service.name}</h2>
              <p>{service.description}</p>
              {service.offerings.length > 0 && (
                <ul>
                  {service.offerings.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              )}
              <a href="/#contact" onClick={() => panel.current?.close()}>
                Enquire about this service &rarr;
              </a>
            </>
          ) : product ? (
            <>
              <ManagedImage source={photoUrl(product)} alt={product[1]} />
              <p>{product[2]}</p>
              <h2>{product[1]}</h2>
              <p>{product[4]}</p>
              <details>
                <summary>Finishes and specifications</summary>
                <p>Ask us about available finishes, dimensions, and installation options for your project.</p>
              </details>
              <Link to="/products/$slug" params={{ slug: product[0] }}>
                View product →
              </Link>
              <a href={productEnquiry(product[1])} target="_blank" rel="noopener">
                Enquire on WhatsApp ↗
              </a>
            </>
          ) : (
            <p>Item unavailable</p>
          )}
        </dialog>
      </div>
    </section>
  );
}
