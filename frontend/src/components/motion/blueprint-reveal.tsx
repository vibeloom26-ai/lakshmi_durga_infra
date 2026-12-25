import { useInView } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ImgHTMLAttributes } from "react";
import { VIEWPORT, usePrefersReducedMotion } from "./ease";
import { FrostReveal } from "./frost-reveal";

type Blueprint = { w: number; h: number; paths: string[] };
const cache = new Map<string, Promise<Blueprint | null>>();
function loadBlueprint(url: string) {
  let pending = cache.get(url);
  if (!pending) {
    pending = fetch(url)
      .then((response) => (response.ok ? (response.json() as Promise<Blueprint>) : null))
      .catch(() => null);
    cache.set(url, pending);
  }
  return pending;
}

type Phase = "idle" | "draw" | "photo";

const segmentsOf = (lines: Blueprint) =>
  lines.paths.flatMap((d) => d.split("M").filter(Boolean).map((part) => "M" + part));

/**
 * A line drawing of the building draws itself on a navy grid, then the real photo
 * fades in behind frosted glass, a clear edge sweeps across it, and the lines
 * settle back to 20%.
 * Plays once, when the frame first comes into view.
 */
export function BlueprintReveal({
  src,
  blueprint,
  alt,
  className,
  ...image
}: {
  src: string;
  /** URL of the traced line data (see scripts/make-blueprints.py). */
  blueprint: string;
  alt: string;
  className?: string;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt" | "className">) {
  const frame = useRef<HTMLSpanElement>(null);
  const near = useInView(frame, { once: true, margin: "400px 0px" });
  const seen = useInView(frame, VIEWPORT);
  const reduced = usePrefersReducedMotion();
  const [lines, setLines] = useState<Blueprint | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>("idle");

  useEffect(() => {
    if (!near) return;
    let live = true;
    void loadBlueprint(blueprint).then((data) => live && setLines(data));
    return () => {
      live = false;
    };
  }, [near, blueprint]);

  useEffect(() => {
    if (!seen || lines === undefined || phase !== "idle") return;
    // No drawing available, or reduced motion: go straight to the photo.
    if (!lines || reduced) {
      setPhase("photo");
      return;
    }
    setPhase("draw");
  }, [seen, lines, reduced, phase]);

  useEffect(() => {
    if (phase !== "draw") return;
    const timer = setTimeout(() => setPhase("photo"), 1300);
    return () => clearTimeout(timer);
  }, [phase]);

  return (
    <span ref={frame} className={"blueprint " + (className ?? "")} data-phase={phase}>
      <FrostReveal className="blueprint-photo" src={src} alt={alt} play={phase === "photo"} {...image} />
      {lines && (
        <svg viewBox={`0 0 ${lines.w} ${lines.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {segmentsOf(lines).map((d, i, all) => (
            // Each line draws on its own; long lines first, details after.
            <path key={i} d={d} pathLength={1} style={{ "--at": i / all.length } as CSSProperties} />
          ))}
        </svg>
      )}
    </span>
  );
}
