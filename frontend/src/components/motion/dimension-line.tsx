import { motion } from "motion/react";
import { EASE, VIEWPORT } from "./ease";

/**
 * A thin technical dimension line with end ticks and a small label, drawn from
 * the centre outwards when it comes into view. Sits beside a section title.
 */
export function DimensionLine({ label, className }: { label: string; className?: string }) {
  const half = { duration: 0.9, ease: EASE };
  return (
    <motion.span
      className={"dimension-line " + (className ?? "")}
      initial="hidden"
      whileInView="shown"
      viewport={VIEWPORT}
    >
      <motion.span
        className="dimension-line-label"
        variants={{ hidden: { opacity: 0, y: 4 }, shown: { opacity: 1, y: 0 } }}
        transition={{ duration: 0.6, ease: EASE, delay: 0.45 }}
      >
        {label}
      </motion.span>
      <svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
        {[
          "M100 6H0",
          "M100 6H200",
        ].map((d) => (
          // No non-scaling stroke here: combined with pathLength it breaks into dashes
          // once the line is stretched wide. A horizontal line stays 1px tall anyway.
          <motion.path
            key={d}
            d={d}
            variants={{ hidden: { pathLength: 0 }, shown: { pathLength: 1 } }}
            transition={half}
          />
        ))}
        {["M0.5 0V12", "M199.5 0V12"].map((d) => (
          <motion.path
            key={d}
            d={d}
            vectorEffect="non-scaling-stroke"
            variants={{ hidden: { opacity: 0 }, shown: { opacity: 1 } }}
            transition={{ duration: 0.3, ease: EASE, delay: 0.75 }}
          />
        ))}
      </svg>
    </motion.span>
  );
}
