import { motion, type Variants } from "motion/react";
import type { ReactNode } from "react";
import { DURATION, EASE, VIEWPORT, fadeOnly, usePrefersReducedMotion } from "./ease";

type Tag =
  "div" | "section" | "article" | "li" | "ul" | "p" | "span" | "header" | "figure" | "dl" | "dd";

function variants(y: number, blur: boolean): Variants {
  return {
    hidden: { opacity: 0, y, ...(blur ? { filter: "blur(10px)" } : {}) },
    shown: { opacity: 1, y: 0, ...(blur ? { filter: "blur(0px)" } : {}) },
  };
}

/** Rise into place once, when scrolled into view. */
export function Reveal({
  as = "div",
  children,
  className,
  delay = 0,
  y = 28,
  blur = false,
  duration = DURATION.base,
  id,
}: {
  as?: Tag;
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  blur?: boolean;
  duration?: number;
  id?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const Component = motion[as];
  return (
    <Component
      id={id}
      className={className}
      variants={variants(y, blur)}
      initial="hidden"
      whileInView="shown"
      viewport={VIEWPORT}
      transition={fadeOnly({ duration, ease: EASE, delay }, reduced)}
    >
      {children}
    </Component>
  );
}

/** Children marked with RevealItem enter one after another. */
export function RevealGroup({
  as = "div",
  children,
  className,
  stagger = 0.08,
  delay = 0,
  inView = true,
}: {
  as?: Tag;
  children: ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
  /** false: play as soon as it mounts (e.g. a step that has just slid in). */
  inView?: boolean;
}) {
  const Component = motion[as];
  return (
    <Component
      className={className}
      initial="hidden"
      {...(inView ? { whileInView: "shown", viewport: VIEWPORT } : { animate: "shown" })}
      variants={{
        hidden: {},
        shown: { transition: { staggerChildren: stagger, delayChildren: delay } },
      }}
    >
      {children}
    </Component>
  );
}

export function RevealItem({
  as = "div",
  children,
  className,
  y = 24,
  blur = false,
}: {
  as?: Tag;
  children: ReactNode;
  className?: string;
  y?: number;
  blur?: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  const Component = motion[as];
  return (
    <Component
      className={className}
      variants={variants(y, blur)}
      transition={fadeOnly({ duration: DURATION.base, ease: EASE }, reduced)}
    >
      {children}
    </Component>
  );
}
