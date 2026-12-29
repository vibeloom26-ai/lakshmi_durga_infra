import { useBlocker, useLocation } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { EASE, usePrefersReducedMotion } from "./ease";
import { scrollToSection } from "./smooth-scroll";

const names: Record<string, string> = {
  "": "Home",
  services: "Services",
  projects: "Our Work",
  products: "Products",
  location: "Location",
  "book-consultation": "Book a Consultation",
  "design-studio": "Design Studio",
  gallery: "Gallery",
  process: "Our Process",
  testimonials: "Testimonials",
  "my-projects": "My Projects",
};

function pageName(pathname: string) {
  const first = pathname.split("/")[1] ?? "";
  return names[first] ?? first.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

const isAdmin = (pathname: string) => pathname.startsWith("/admin");
// /projects opens with its own glass doors, and project pages zoom in from their card.
const isProjectPage = (pathname: string) => /^\/projects(\/|$)/.test(pathname);

type Phase = "cover" | "reveal";

/**
 * Between public pages a navy curtain rises over the old page, the route changes
 * underneath it, and the curtain carries on upward off the new page.
 * Back/forward and admin navigation skip it; reduced motion gets a short fade.
 */
export function PageCurtain() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const hash = useLocation({ select: (location) => location.hash });
  const reduced = usePrefersReducedMotion();
  const [curtain, setCurtain] = useState<{ label: string; phase: Phase } | null>(null);
  const covered = useRef<(() => void) | null>(null);
  const shownPath = useRef(pathname);

  useBlocker({
    enableBeforeUnload: false,
    shouldBlockFn: async ({ current, next, action }) => {
      if (action === "BACK" || action === "FORWARD" || action === "GO") return false;
      if (current.pathname === next.pathname) return false;
      if (isAdmin(current.pathname) || isAdmin(next.pathname)) return false;
      // Into or out of a project page the photo itself zooms across instead.
      if (isProjectPage(current.pathname) || isProjectPage(next.pathname)) return false;
      await new Promise<void>((resolve) => {
        covered.current = resolve;
        setCurtain({ label: pageName(next.pathname), phase: "cover" });
        // Never hold navigation hostage to an animation.
        setTimeout(resolve, 1100);
      });
      covered.current = null;
      return false;
    },
  });

  useEffect(() => {
    if (pathname === shownPath.current) return;
    shownPath.current = pathname;
    if (!curtain) return;
    // Links such as About Us arrive at their section of the landing page.
    if (!hash || !scrollToSection(hash, true)) scrollToSection(null, true);
    setCurtain((now) => (now ? { ...now, phase: "reveal" } : now));
  }, [pathname, hash, curtain]);

  // If a navigation fails and the page never changes, lift the curtain anyway.
  useEffect(() => {
    if (curtain?.phase !== "cover") return;
    const lift = setTimeout(
      () => setCurtain((now) => (now ? { ...now, phase: "reveal" } : now)),
      4000,
    );
    return () => clearTimeout(lift);
  }, [curtain?.phase]);

  return (
    <AnimatePresence>
      {curtain && (
        <motion.div
          key="curtain"
          className="page-curtain"
          aria-hidden="true"
          initial={reduced ? { opacity: 0 } : { y: "100%" }}
          animate={
            curtain.phase === "cover"
              ? reduced
                ? { opacity: 1 }
                : { y: "0%" }
              : reduced
                ? { opacity: 0 }
                : { y: "-100%" }
          }
          transition={{
            duration: reduced ? 0.3 : curtain.phase === "cover" ? 0.7 : 0.85,
            ease: EASE,
            delay: curtain.phase === "reveal" ? 0.12 : 0,
          }}
          onAnimationComplete={() => {
            if (curtain.phase === "cover") covered.current?.();
            else setCurtain(null);
          }}
        >
          <motion.span
            className="page-curtain-label"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: curtain.phase === "cover" ? 1 : 0, y: 0 }}
            transition={{ duration: 0.6, ease: EASE, delay: curtain.phase === "cover" ? 0.15 : 0 }}
          >
            {curtain.label}
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
