import { motion } from "motion/react";
import { Fragment } from "react";
import { DURATION, EASE, VIEWPORT, fadeOnly, usePrefersReducedMotion } from "./ease";

/**
 * Text that rises out of a mask, word by word or line by line.
 * Screen readers get the plain text once; the pieces are hidden from them.
 */
export function SplitText({
  text,
  lines,
  by = "word",
  className,
  delay = 0,
  stagger,
  blur = false,
  inView = true,
}: {
  text: string;
  /** Explicit line breaks for by="line"; defaults to splitting on full stops. */
  lines?: string[];
  by?: "word" | "line";
  className?: string;
  delay?: number;
  stagger?: number;
  blur?: boolean;
  /** false: animate on mount (use a React key to replay on change). */
  inView?: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  const pieces =
    by === "line"
      ? (lines ?? text.split(/(?<=\.)\s+/)).filter(Boolean)
      : text.split(/\s+/).filter(Boolean);
  const gap = stagger ?? (by === "line" ? 0.14 : 0.05);
  const trigger = inView
    ? { initial: "hidden", whileInView: "shown", viewport: VIEWPORT }
    : { initial: "hidden", animate: "shown" };

  return (
    <motion.span
      className={["split-text", by === "line" ? "split-lines" : "", className ?? ""].join(" ")}
      {...trigger}
      variants={{
        hidden: {},
        shown: { transition: { staggerChildren: reduced ? 0 : gap, delayChildren: delay } },
      }}
    >
      <span className="sr-only">{text}</span>
      {pieces.map((piece, index) => (
        <Fragment key={index + piece}>
          <span className="split-mask" aria-hidden="true">
            <motion.span
              className="split-piece"
              variants={{
                hidden: { y: "110%", opacity: 0, ...(blur ? { filter: "blur(8px)" } : {}) },
                shown: { y: "0%", opacity: 1, ...(blur ? { filter: "blur(0px)" } : {}) },
              }}
              transition={fadeOnly({ duration: DURATION.base, ease: EASE }, reduced)}
            >
              {piece}
            </motion.span>
          </span>
          {by === "word" && index < pieces.length - 1 ? <span aria-hidden="true"> </span> : null}
        </Fragment>
      ))}
    </motion.span>
  );
}
