import { useEffect } from "react";

/**
 * Glass edge: cards marked `.glass-edge` get a 1px border that brightens where the
 * cursor is. One listener for the whole page writes the pointer position into the
 * hovered card's CSS variables; the CSS draws the border. Mouse and trackpad only:
 * nothing runs on touch screens.
 */
export function useGlassEdges() {
  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    if (!fine.matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;
    const update = () => {
      frame = 0;
      const event = last;
      if (!event || !(event.target instanceof Element)) return;
      const card = event.target.closest<HTMLElement>(".glass-edge");
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--edge-x", `${event.clientX - box.left}px`);
      card.style.setProperty("--edge-y", `${event.clientY - box.top}px`);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      last = event;
      if (!frame) frame = requestAnimationFrame(update);
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);
}
