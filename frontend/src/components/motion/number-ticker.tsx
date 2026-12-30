import { AnimatePresence, animate, motion, useInView } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { DURATION, EASE, usePrefersReducedMotion } from "./ease";

/** Counts up to a number the first time it scrolls into view. */
export function NumberTicker({
  value,
  from = 0,
  duration = 1.6,
  className,
}: {
  value: number;
  from?: number;
  duration?: number;
  className?: string;
}) {
  const element = useRef<HTMLSpanElement>(null);
  const seen = useInView(element, { once: true, margin: "0px 0px -10% 0px" });
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const node = element.current;
    if (!node || !seen || reduced) return;
    const controls = animate(from, value, {
      duration,
      ease: EASE,
      onUpdate: (latest) => (node.textContent = String(Math.round(latest))),
    });
    return () => controls.stop();
  }, [seen, reduced, from, value, duration]);

  // The final value is in the markup, so it reads correctly without JavaScript.
  return (
    <span ref={element} className={className} style={{ fontVariantNumeric: "tabular-nums" }}>
      {value}
    </span>
  );
}

/**
 * A slot-machine roll: the old value leaves upward, the new one rises from below
 * (reversed when moving backwards).
 */
export function RollingText({
  value,
  direction = 1,
  className,
}: {
  value: ReactNode;
  direction?: number;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const sign = direction < 0 ? -1 : 1;
  return (
    <span className={"rolling-text " + (className ?? "")}>
      <AnimatePresence mode="popLayout" initial={false} custom={sign}>
        <motion.span
          key={String(value)}
          className="rolling-text-value"
          custom={sign}
          variants={{
            enter: (s: number) => (reduced ? { opacity: 0 } : { y: `${100 * s}%`, opacity: 0 }),
            centre: { y: "0%", opacity: 1 },
            leave: (s: number) => (reduced ? { opacity: 0 } : { y: `${-100 * s}%`, opacity: 0 }),
          }}
          initial="enter"
          animate="centre"
          exit="leave"
          transition={{ duration: reduced ? 0.3 : DURATION.quick, ease: EASE }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
