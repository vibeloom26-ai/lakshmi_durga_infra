import Lenis from "lenis";
import { cancelFrame, frame, motion, useScroll, useSpring } from "motion/react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const LenisContext = createContext<Lenis | null>(null);
let current: Lenis | null = null;

/**
 * Lenis eases the real window scroll, so the canvas walkthrough (which reads
 * window.scrollY every frame) and Motion's useScroll share one scroll source.
 * Lenis is advanced inside Motion's own frame loop to keep them in step.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let instance: Lenis | null = null;
    const step = ({ timestamp }: { timestamp: number }) => instance?.raf(timestamp);

    function start() {
      if (reduced.matches) return;
      instance = new Lenis({
        lerp: 0.09,
        smoothWheel: true,
        // In-page links are handled below, so they can allow for the navbar.
        anchors: false,
        autoRaf: false,
        // Dialogs, drawers and anything marked data-lenis-prevent keep native scrolling.
        prevent: (node: HTMLElement) =>
          Boolean(node.closest("dialog, [data-lenis-prevent], .nav-links.open")),
      });
      current = instance;
      frame.update(step, true);
      setLenis(instance);
    }
    function stop() {
      cancelFrame(step);
      instance?.destroy();
      instance = null;
      current = null;
      setLenis(null);
    }
    const restart = () => {
      stop();
      start();
    };
    // Same-page links such as #products or /#contact glide to their section.
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
      if (!document.getElementById(decodeURIComponent(url.hash.slice(1)))) return;
      event.preventDefault();
      scrollToSection(decodeURIComponent(url.hash.slice(1)));
    }
    start();
    reduced.addEventListener("change", restart);
    document.addEventListener("click", onClick);
    return () => {
      reduced.removeEventListener("change", restart);
      document.removeEventListener("click", onClick);
      stop();
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

export function useLenis() {
  return useContext(LenisContext);
}

/** Jump without fighting an in-flight Lenis glide. */
export function scrollToY(top: number, immediate = true) {
  if (current) current.scrollTo(top, { immediate, force: true });
  else window.scrollTo({ top, behavior: immediate ? "instant" : "smooth" });
}

let glidingUntil = 0;
/** True while a link-driven glide is under way, so pinned sections let it pass. */
export function isGliding() {
  return performance.now() < glidingUntil;
}

/** Height of the fixed navbar, so sections are not tucked underneath it. */
function navOffset() {
  return document.querySelector<HTMLElement>(".site-nav")?.offsetHeight ?? 0;
}

/**
 * Scroll to a section by id (or the top with null), leaving room for the navbar.
 * Images above the target can still be loading, so the position is checked again
 * once the glide ends.
 */
export function scrollToSection(id: string | null, immediate = false) {
  const target = () => {
    const element = id ? document.getElementById(id) : null;
    if (id && !element) return null;
    return element ? element.getBoundingClientRect().top + window.scrollY - navOffset() : 0;
  };
  const settle = () => {
    const top = target();
    if (top !== null && Math.abs(top - window.scrollY) > 4) scrollToY(top);
  };
  const top = target();
  if (top === null) return false;
  if (immediate || !current) {
    scrollToY(top, immediate || matchMedia("(prefers-reduced-motion: reduce)").matches);
    setTimeout(settle, 400);
  } else {
    glidingUntil = performance.now() + 1500;
    current.scrollTo(top, {
      duration: 1.2,
      force: true,
      onComplete: () => {
        glidingUntil = 0;
        settle();
      },
    });
  }
  return true;
}

/** Thin amber line that fills with page progress. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return <motion.span className="scroll-progress" style={{ scaleX }} aria-hidden="true" />;
}
