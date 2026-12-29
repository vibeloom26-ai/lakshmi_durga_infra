import { useSyncExternalStore } from "react";

/** House easing: calm, heavy and precise, like a door settling into its frame. */
export const EASE = [0.22, 1, 0.36, 1] as const;
export const EASE_CSS = "cubic-bezier(0.22, 1, 0.36, 1)";

export const DURATION = { quick: 0.8, base: 1, slow: 1.2, slower: 1.4 } as const;

/** Reveal once, a little before the element is fully on screen. */
export const VIEWPORT = { once: true, margin: "0px 0px -12% 0px" } as const;

/** Small buttons are the only place a springy response is allowed. */
export const BUTTON_SPRING = { stiffness: 220, damping: 16, mass: 0.6 } as const;

function subscribeQuery(query: string) {
  return (notify: () => void) => {
    const list = matchMedia(query);
    list.addEventListener("change", notify);
    return () => list.removeEventListener("change", notify);
  };
}

export function useMediaQuery(query: string, serverValue = false) {
  return useSyncExternalStore(
    subscribeQuery(query),
    () => matchMedia(query).matches,
    () => serverValue,
  );
}

/** A mouse or trackpad: tilt, magnetic pull and the custom cursor only run here. */
export function useFinePointer() {
  return useMediaQuery("(hover: hover) and (pointer: fine)", false);
}

export function usePrefersReducedMotion() {
  return useMediaQuery("(prefers-reduced-motion: reduce)", false);
}

const still = { duration: 0 } as const;

/**
 * With reduced motion, movement, blur and wipes settle at once and only the fade
 * remains. Components keep one set of animated values either way, so the server
 * markup and the first client render always match.
 */
export function fadeOnly<T extends object>(transition: T, reduced: boolean) {
  if (!reduced) return transition;
  return {
    ...transition,
    duration: 0.4,
    x: still,
    y: still,
    scale: still,
    rotate: still,
    filter: still,
    clipPath: still,
  };
}
