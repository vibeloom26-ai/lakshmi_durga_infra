import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { useState, type ReactNode } from "react";
import { EASE, useFinePointer, usePrefersReducedMotion } from "./ease";

const FOLLOW = { stiffness: 380, damping: 34, mass: 0.5 } as const;

/**
 * A circular "View" cursor that follows the pointer over elements marked
 * data-cursor inside this area. Mouse and trackpad only.
 */
export function CursorArea({
  children,
  className,
  label = "View",
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  const fine = useFinePointer();
  const reduced = usePrefersReducedMotion();
  const x = useSpring(useMotionValue(0), FOLLOW);
  const y = useSpring(useMotionValue(0), FOLLOW);
  const [shown, setShown] = useState(false);
  const enabled = fine && !reduced;

  return (
    <div
      className={"cursor-area " + (className ?? "")}
      data-cursor-active={(enabled && shown) || undefined}
      onPointerMove={(event) => {
        if (!enabled || event.pointerType !== "mouse") return;
        const over = Boolean((event.target as Element).closest("[data-cursor]"));
        if (over !== shown) setShown(over);
        if (!shown) {
          x.jump(event.clientX);
          y.jump(event.clientY);
        }
        x.set(event.clientX);
        y.set(event.clientY);
      }}
      onPointerLeave={() => setShown(false)}
    >
      {children}
      <AnimatePresence>
        {enabled && shown && (
          <motion.span
            className="view-cursor"
            style={{ x, y }}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            aria-hidden="true"
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
