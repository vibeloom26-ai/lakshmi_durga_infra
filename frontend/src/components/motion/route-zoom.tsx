import { motion } from "motion/react";
import { useLayoutEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { EASE } from "./ease";

/**
 * Shared-element zoom across routes: a project card's photo grows into the
 * detail page hero, and the hero shrinks back into its card on the way back.
 *
 * The outgoing element records where it was; the matching element on the next
 * page (same key) hides itself, measures where it landed once scrolling has
 * settled, and a floating copy of the photo flies between the two.
 */
type Box = { left: number; top: number; width: number; height: number; radius: string };
type Flight = { id: number; key: string; src: string; from: Box; to?: Box; claimed?: boolean };

let flight: Flight | null = null;
let next = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = () => flight;

const boxOf = (element: Element): Box => {
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    radius: getComputedStyle(element).borderRadius,
  };
};
const visible = (box: Box) =>
  box.width > 0 && box.top < innerHeight && box.top + box.height > 0;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Call as a card or hero leaves: its photo will fly to the matching element. */
export function launchZoom(key: string, element: Element | null, src: string) {
  if (!element || reduced()) return;
  const from = boxOf(element);
  if (!visible(from)) return;
  const id = ++next;
  flight = { id, key, src, from };
  emit();
  // Nothing claimed it (the next page has no matching element): let it go.
  setTimeout(() => {
    if (flight?.id === id && !flight.claimed) {
      flight = null;
      emit();
    }
  }, 900);
}

/**
 * For the element a zoom may land on. Returns true while it should stay hidden
 * (the flying copy is standing in for it). Pass launchOnLeave to send the photo
 * back when this element's page is left, e.g. the detail page hero.
 */
export function useZoomLanding(
  key: string,
  ref: RefObject<Element | null>,
  { src, launchOnLeave = false }: { src: string; launchOnLeave?: boolean },
) {
  const current = useSyncExternalStore(subscribe, read, () => null);
  const [landing, setLanding] = useState<number | null>(null);
  useLayoutEffect(() => {
    // Layout effects run after the previous page has been taken down (and so has
    // recorded its photo) and before this page is painted.
    const element = ref.current;
    const mine = flight;
    if (mine && mine.key === key && !mine.claimed && element) {
      mine.claimed = true;
      setLanding(mine.id);
      // Wait for the router to restore or reset the scroll position first.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (flight !== mine) return;
          const to = boxOf(element);
          flight = visible(to) ? { ...mine, to } : null;
          emit();
        }),
      );
    }
    return () => {
      if (launchOnLeave) launchZoom(key, element, src);
    };
    // Runs once per mount: arrival is decided when the page first renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return landing !== null && current?.id === landing;
}

/** Renders the flying photo. Mount once, near the root. */
export function RouteZoomLayer() {
  const current = useSyncExternalStore(subscribe, read, () => null);
  if (!current) return null;
  const { from, to } = current;
  const box = (b: Box) => ({
    left: b.left,
    top: b.top,
    width: b.width,
    height: b.height,
    borderRadius: b.radius,
  });
  return (
    <motion.img
      key={current.id}
      className="route-zoom-flight"
      src={current.src}
      alt=""
      aria-hidden="true"
      initial={{ ...box(from), opacity: 1 }}
      animate={to ? box(to) : { ...box(from), opacity: current.claimed ? 1 : 0 }}
      // Unclaimed (no matching element on the new page): fade away almost at once.
      transition={{ duration: to ? 0.75 : 0.25, ease: EASE, delay: to ? 0 : 0.15 }}
      onAnimationComplete={() => {
        if (!to || flight?.id !== current.id) return;
        flight = null;
        emit();
      }}
    />
  );
}
