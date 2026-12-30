import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "./ease";

/**
 * Sliding glass doors: two frosted panels with an aluminium inner edge meet in the
 * middle, then slide apart to the left and right to show what is behind them. Runs
 * once and then removes itself.
 *
 * Only one element uses backdrop-filter: a single blur layer whose two halves are
 * mask layers that slide apart in step with the tinted door panels. While the doors
 * are up, the navbar drops its own blur so there is never more than one on screen.
 *
 * - `page`: covers the viewport below the navbar and opens straight away, including
 *   on the server-rendered page (pure CSS, so it does not wait for JavaScript).
 * - `section`: covers its positioned parent and opens when `open` becomes true.
 */
export function GlassDoors({ mode, open = true }: { mode: "page" | "section"; open?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const [done, setDone] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const running = open && !done && !reduced;
  useEffect(() => {
    if (!running) return;
    document.documentElement.setAttribute("data-glass-doors", "");
    return () => {
      document.documentElement.removeAttribute("data-glass-doors");
    };
  }, [running]);

  if (done || reduced) return null;
  // A section's doors are added in the browser only, so content never ships hidden.
  if (mode === "section" && !mounted) return null;
  return (
    <div
      className="glass-doors"
      data-mode={mode}
      data-open={open || undefined}
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget.lastElementChild) setDone(true);
      }}
    >
      <span className="glass-doors-blur" />
      <span className="glass-door" data-side="left" />
      <span className="glass-door" data-side="right" />
    </div>
  );
}
