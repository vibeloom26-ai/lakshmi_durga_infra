import { useInView } from "motion/react";
import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { VIEWPORT, usePrefersReducedMotion } from "./ease";

type FrostState = "frosted" | "clearing" | "clear";

/** How long the clear edge takes to cross the photo; matches the CSS transition. */
const SWEEP_MS = 1100;

/**
 * Frosted-to-clear glass: the photo starts behind frosted glass (blurred, a little
 * desaturated, with a faint white film) and a clear edge sweeps across it from left
 * to right, once. Only the mask position animates; the blur itself is static.
 *
 * By default it plays when the photo first comes into view. Pass `play` to start it
 * from outside instead (BlueprintReveal starts it once its line drawing is done).
 */
export function FrostReveal({
  src,
  alt,
  play,
  className,
  ...image
}: {
  src: string;
  alt: string;
  play?: boolean;
  className?: string;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt" | "className">) {
  const frame = useRef<HTMLSpanElement>(null);
  const seen = useInView(frame, VIEWPORT);
  const reduced = usePrefersReducedMotion();
  const [state, setState] = useState<FrostState>("frosted");
  const go = play ?? seen;

  useEffect(() => {
    if (reduced) {
      setState("clear");
      return;
    }
    if (!go || state !== "frosted") return;
    // Let the frosted state paint first, so the sweep has somewhere to start from.
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setState("clearing"));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [go, reduced, state]);

  useEffect(() => {
    if (state !== "clearing") return;
    // Once clear, drop the frosted copy so it costs nothing afterwards.
    const timer = setTimeout(() => setState("clear"), SWEEP_MS + 100);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <span ref={frame} className={"frost " + (className ?? "")} data-state={state}>
      <img src={src} alt={alt} {...image} />
      {state !== "clear" && (
        <span className="frost-layer" aria-hidden="true">
          <img src={src} alt="" decoding="async" loading={image.loading} />
        </span>
      )}
    </span>
  );
}
