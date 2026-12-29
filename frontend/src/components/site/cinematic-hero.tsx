import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { photoUrl } from "@/lib/platform/catalogue";
import { useLiveCatalogue } from "@/lib/platform/live-catalogue";
import { useLiveServices } from "@/lib/platform/live-services";
import { productEnquiry } from "./products";
import commercialRoute from "@/lib/commercial-route.json";
import reviewedClips from "@/lib/commercial-review.json";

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
  count: number;
  url: (frame: number) => string;
  markers: Marker[];
};
export type Walkthrough = {
  id: string;
  label: string;
  title: string;
  poster: string;
  chapters: [number, string][];
  desktop: Sequence;
  mobile?: Sequence;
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
      frames.push(`/walk.local/${clip.folder}/${i}.webp`);
    }
    times.push((frames.length - 1) / 24);
  }
  const duration = times.at(-1)!;
  const complete = frames.every(path => files.has(path));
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
  return {
    id: "showroom",
    durationSeconds: duration,
    title: "Commercial spaces",
    label: "Lakshmi Durga Infrastructure",
    poster: complete ? frames[0]! : "/walk.local/storyboard/1.png",
    posterOnly: !complete,
    chapters: times.map((time, i) => [time / duration, commercialRoute[i]!.name]),
    routeTimes: secondsAtAnchor.slice(0, times.length),
    desktop: { count: frames.length, url: frame => frames[frame]!, markers },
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
      const path = `/walk.local/${folder}/${sample}.webp`;
      if (!files.has(path)) complete = false;
      frames.push(path);
    }
  }
  return {
    id: "showroom",
    durationSeconds: duration,
    title: "Commercial spaces",
    label: "Lakshmi Durga Infrastructure",
    poster: "/walk.local/storyboard/1.png",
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
  poster: "/walk.local/approach/0.jpg",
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
      return "/walk.local/" + legs[leg] + "/" + (frame - leg * stride) + ".jpg";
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
      return "/walk.local/" + route[leg] + "/" + (frame - leg * stride) + ".jpg";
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
  poster: "/walk.local/master.jpg",
  chapters: [
    [0, "Approach"],
    [0.42, "Canopy"],
    [0.72, "Doorway"],
  ],
  desktop: {
    count: 121,
    url: (frame) => "/walk.local/" + frame + ".jpg",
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
  [0, .5], [8, .5], [12, .5], [16, .335], [23, .49], [30, .54],
  [33, .5], [39, .52], [43, .5], [49, .51], [53, .5], [58, .54],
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

function frameShowroom(canvas: HTMLCanvasElement, seconds: number) {
  const i = portraitCentres.findIndex(([time]) => time >= seconds);
  const [start, x] = portraitCentres[Math.max(0, i - 1)]!;
  const [end, y] = portraitCentres[i]!;
  const t = end === start ? 0 : (seconds - start) / (end - start);
  const centre = x + (y - x) * t * t * (3 - 2 * t);
  const { clientWidth, clientHeight } = canvas.parentElement!;
  const visible = clientWidth * canvas.height / (clientHeight * canvas.width);
  const fraction = clientWidth >= clientHeight || visible >= 1
    ? .5
    : Math.min(1, Math.max(0, (centre - visible / 2) / (1 - visible)));
  canvas.style.objectPosition = `${fraction * 100}% 50%`;
}

function locate(marker: Marker, progress: number, canvas: HTMLCanvasElement) {
  if (marker.hidden.some(([a, b]) => progress >= a && progress <= b)) return;
  const end = marker.track.findIndex(([time], i) => i > 0 && time >= progress);
  const from = marker.track[end - 1];
  const to = marker.track[end];
  if (!from || !to || progress < from[0] || to[0] <= from[0]) return;
  const t = (progress - from[0]) / (to[0] - from[0]);
  const { width, height } = canvas;
  const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
  if (!width || !height || !w || !h || from[1].length !== to[1].length) return;
  const scale =
    getComputedStyle(canvas).objectFit === "contain"
      ? Math.min(w / width, h / height)
      : Math.max(w / width, h / height);
  const anchor = parseFloat(canvas.style.objectPosition || "50%") / 100;
  const points = from[1].map<Vertex>(([x, y], i) => {
    const [u, v] = to[1][i]!;
    return [
      (w - width * scale) * anchor + (x + (u - x) * t) * width * scale,
      h / 2 + (y + (v - y) * t - 0.5) * height * scale,
    ];
  });
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const left = Math.max(0, Math.min(...xs)),
    top = Math.max(0, Math.min(...ys));
  const rw = Math.min(w, Math.max(...xs)) - left,
    rh = Math.min(h, Math.max(...ys)) - top;
  // Small visible fragments stay available via Explore Materials only.
  if (rw < 48 || rh < 48) return;
  return {
    left,
    top,
    width: rw,
    height: rh,
    clipPath:
      "polygon(" + points.map(([x, y]) => x - left + "px " + (y - top) + "px").join(",") + ")",
  };
}

export function CinematicHero({ tour }: { tour: Walkthrough }) {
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
  const [explored, setExplored] = useState(false);
  const press = useRef<{
    id: number;
    x: number;
    y: number;
    scroll: number;
    frame: number;
    target: string;
  } | null>(null);
  function open(marker?: Marker) {
    setExplored(true);
    setSelected(marker);
    const dialog = panel.current!;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector("button")?.focus({ preventScroll: true });
  }

  useEffect(() => {
    const section = root.current!;
    const canvas = surface.current!;
    const context = canvas.getContext("2d", { alpha: false });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const small = matchMedia("(max-width: 760px)");
    let dispose = () => {};
    const stage = canvas.parentElement!;
    let layout: { width: number; height: number; distance: number; top: number } | undefined;
    let progress: number | undefined;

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
          frameShowroom(canvas, routeTime(tour, Number(canvas.dataset["pose"])));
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
      const sequence = small.matches && tour.mobile ? tour.mobile : tour.desktop;
      const last = sequence.count - 1;
      let radius = small.matches ? 3 : 6;
      const cache = new Map<number, HTMLImageElement>();
      let disposed = false;
      let target = 0;
      let landing = 0;
      let painted = -1;
      let direction = 1;
      let scheduled = 0;
      let pending = 0;
      let pose: number | undefined;
      let destination = -1;
      let origin = 0;
      let started = 0;
      const loading = new Set<number>();
      function retain(index: number) {
        return index === landing || Math.abs(index - target) <= radius ||
          (tour.id === "showroom" && index === last && landing >= last * 0.8);
      }
      function request(index: number) {
        if (pending >= 3 || index < 0 || index > last || cache.has(index) || loading.has(index))
          return;
        pending++;
        loading.add(index);
        const image = new Image();
        image.fetchPriority = index === landing || index === target ? "high" : "low";
        image.src = tour.id === "showroom" && index === 0 ? tour.poster : sequence.url(index);
        image
          .decode()
          .then(() => {
            if (!disposed && retain(index)) cache.set(index, image);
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
        radius = small.matches ? 3 : 6;
        const offset = window.scrollY - bounds.top;
        const position = Math.max(0, Math.min(1, offset / bounds.distance));
        progress = offset >= 0 && offset <= bounds.distance ? position : undefined;
        if (tour.id === "showroom") {
          const now = performance.now();
          if (destination !== position) {
            origin = pose ?? position;
            destination = position;
            started = now;
          }
          const t = Math.min(1, (now - started) / (small.matches ? 80 : 120));
          pose = t === 1 ? position : position + (origin - position) * (1 - t) ** 3;
          if (pose !== position) schedule();
        }
        // Decode the final scroll destination while the eased pose catches up.
        landing = Math.round(last * position);
        const next = Math.round(last * (pose ?? position));
        if (next !== target) direction = Math.sign(next - target);
        target = next;
        for (const index of cache.keys())
          if (!retain(index)) cache.delete(index);
        request(landing);
        request(target);
        // Keep the last pose ready as the sticky stage approaches its handoff.
        if (tour.id === "showroom" && landing >= last * 0.8 && pending < 2)
          request(last);
        // Reserve a decoder for new input and skip speculative frames during jumps.
        for (let step = 1; landing === target && step <= radius && pending < 2; step++) {
          request(target + direction * step);
          if (step === 1 && pending < 2) request(target - direction * step);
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
        if (canvas.width !== image.naturalWidth || canvas.height !== image.naturalHeight) {
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
        }
        context!.drawImage(image, 0, 0);
        if (tour.id === "showroom") {
          canvas.dataset["pose"] = String(frame / last);
          frameShowroom(canvas, routeTime(tour, frame / last));
        }
        painted = frame;
        if (frame > 0) setExplored(true);
        setView({ progress: frame / last, sequence, ready: true });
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
      window.addEventListener("scroll", schedule, { passive: true });
      dispose = () => {
        disposed = true;
        observer.disconnect();
        window.removeEventListener("resize", schedule);
        cancelAnimationFrame(scheduled);
        window.removeEventListener("scroll", schedule);
        dialog.removeEventListener("close", schedule);
        cache.clear();
      };
      schedule();
    }
    start();
    function switchMedia() {
      if (tour.mobile && !reduced.matches) start(true);
    }
    const reset = () => start();
    small.addEventListener("change", switchMedia);
    reduced.addEventListener("change", reset);
    return () => {
      dispose();
      small.removeEventListener("change", switchMedia);
      reduced.removeEventListener("change", reset);
    };
  }, [tour]);

  const chapter = tour.chapters.filter(([time]) => time <= view.progress).at(-1);
  return (
    <section ref={root} className="walk" data-tour={tour.id} data-static={fallback}
      style={tour.durationSeconds && !fallback ? {
        height: `calc(100svh + var(--tour-travel) * ${(tour.routeTimes?.at(-1) ?? tour.durationSeconds) / totalSeconds})`,
      } : undefined}>
      <div className="walk-stage">
        <img
          src={tour.poster}
          hidden={tour.id === "showroom" && view.ready && !fallback}
          alt={
            tour.id === "entrance-review" || tour.id === "showroom"
              ? "Glazed commercial building viewed from the forecourt"
              : "Commercial building with reflective blue glazing and illuminated entrance"
          }
        />
        <canvas ref={surface} hidden={fallback || !view.ready} aria-hidden="true" />
        <div className="walk-copy">
          <span>{fallback ? "Commercial · Architectural reference" : tour.label}</span>
          <h1>{fallback ? "Commercial spaces" : tour.title}</h1>
        </div>
        {!fallback &&
          view.ready &&
          surface.current &&
          view.sequence.markers.map((marker) => {
            const item = nameOf(marker);
            const point = locate(marker, view.progress, surface.current!);
            if (!item || !point) return null;
            return (
              <button
                type="button"
                className="walk-material"
                key={marker.id}
                style={point}
                aria-label={item}
                aria-haspopup="dialog"
                onPointerDown={(e) => {
                  press.current =
                    e.isPrimary && e.button === 0
                      ? {
                          id: e.pointerId,
                          x: e.clientX,
                          y: e.clientY,
                          scroll: window.scrollY,
                          frame: view.progress,
                          target: marker.id,
                        }
                      : null;
                }}
                onPointerMove={(e) => {
                  const down = press.current;
                  if (
                    down &&
                    down.id === e.pointerId &&
                    Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8
                  )
                    press.current = null;
                }}
                onPointerCancel={() => {
                  press.current = null;
                }}
                onClick={(e) => {
                  const down = press.current;
                  press.current = null;
                  if (
                    e.detail === 0 ||
                    (down &&
                      down.target === marker.id &&
                      down.frame === view.progress &&
                      Math.abs(window.scrollY - down.scroll) < 3 &&
                      Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 8)
                  )
                    open(marker);
                }}
              />
            );
          })}
        {!fallback && view.ready && view.sequence.markers.length > 0 && (
          <p className="walk-hint" data-dismissed={explored}>
            Tap or click materials to explore.
          </p>
        )}
        <div className="walk-nav">
          {!fallback &&
            (view.ready ? (
              <>
                <span>{chapter?.[1]} · Scroll to explore</span>
                <progress aria-label="Walkthrough" value={view.progress} max={1} />
              </>
            ) : (
              <progress aria-label="Loading first frame" />
            ))}
          <button ref={browse} aria-haspopup="dialog" onClick={() => open()}>
            Explore Materials
          </button>
          <a href="#products">Discover products ↓</a>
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
              {tour.desktop.markers.map(
                (marker) =>
                  nameOf(marker) && (
                    <button key={marker.id} onClick={() => open(marker)}>
                      {marker.kind === "product" ? "Product" : "Service"} &middot; {nameOf(marker)}{" "}
                      &rarr;
                    </button>
                  ),
              )}
              <Link to="/products">Browse products &rarr;</Link>
              <Link to="/services">Browse services &rarr;</Link>
            </>
          ) : service ? (
            <>
              {service.cover && <img src={service.cover.path} alt={service.cover.alt} />}
              <h2>{service.name}</h2>
              <p>{service.description}</p>
              {service.offerings.length > 0 && (
                <ul>
                  {service.offerings.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              )}
              <Link to="/services/$slug" params={{ slug: service.slug }}>
                Explore service &rarr;
              </Link>
              <Link to="/contact">Enquire about this service &rarr;</Link>
            </>
          ) : product ? (
            <>
              <img src={photoUrl(product)} alt={product[1]} />
              <h2>{product[1]}</h2>
              <p>{product[4]}</p>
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
