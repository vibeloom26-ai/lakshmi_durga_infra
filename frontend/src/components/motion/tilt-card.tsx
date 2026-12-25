import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import type { ReactNode } from "react";
import { useFinePointer, usePrefersReducedMotion } from "./ease";

const SETTLE = { stiffness: 140, damping: 22, mass: 0.8 } as const;

/**
 * A gentle 3D tilt (6° at most) with a soft highlight that follows the pointer.
 * Touch screens and reduced motion get a flat card.
 */
export function TiltCard({
  children,
  className,
  max = 6,
  disabled = false,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
  disabled?: boolean;
}) {
  const fine = useFinePointer();
  const reduced = usePrefersReducedMotion();
  const rotateX = useSpring(useMotionValue(0), SETTLE);
  const rotateY = useSpring(useMotionValue(0), SETTLE);
  // The highlight is a fixed gradient moved with transforms, so nothing repaints.
  const lightX = useMotionValue(0.5);
  const lightY = useMotionValue(0.5);
  const shiftX = useTransform(lightX, (v) => `${(v - 0.5) * 50}%`);
  const shiftY = useTransform(lightY, (v) => `${(v - 0.5) * 50}%`);
  const active = fine && !reduced && !disabled;

  return (
    <motion.div
      className={"tilt-card " + (className ?? "")}
      style={active ? { rotateX, rotateY, transformPerspective: 900 } : {}}
      data-tilt={active || undefined}
      onPointerMove={(event) => {
        if (!active || event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        const px = (event.clientX - box.left) / box.width;
        const py = (event.clientY - box.top) / box.height;
        rotateY.set((px - 0.5) * 2 * max);
        rotateX.set(-(py - 0.5) * 2 * max);
        lightX.set(px);
        lightY.set(py);
      }}
      onPointerLeave={() => {
        rotateX.set(0);
        rotateY.set(0);
      }}
    >
      {children}
      {active && (
        <motion.span className="tilt-light" style={{ x: shiftX, y: shiftY }} aria-hidden="true" />
      )}
    </motion.div>
  );
}
