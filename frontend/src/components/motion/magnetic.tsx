import { motion, useMotionValue, useSpring } from "motion/react";
import type { ReactNode } from "react";
import { BUTTON_SPRING, useFinePointer, usePrefersReducedMotion } from "./ease";

/**
 * Pulls its child toward the cursor, at most ~30% of its own size,
 * and springs back on leave. Mouse and trackpad only.
 */
export function Magnetic({
  children,
  className,
  strength = 0.3,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const fine = useFinePointer();
  const reduced = usePrefersReducedMotion();
  const x = useSpring(useMotionValue(0), BUTTON_SPRING);
  const y = useSpring(useMotionValue(0), BUTTON_SPRING);
  const active = fine && !reduced;

  return (
    <motion.span
      className={"magnetic " + (className ?? "")}
      style={active ? { x, y } : {}}
      onPointerMove={(event) => {
        if (!active || event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height / 2);
        const limit = (size: number, d: number) =>
          Math.max(-size * strength, Math.min(size * strength, d * strength * 1.4));
        x.set(limit(box.width, dx));
        y.set(limit(box.height, dy));
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.span>
  );
}
