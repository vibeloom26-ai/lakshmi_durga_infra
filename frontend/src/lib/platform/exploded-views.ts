import type { ExplodedLayer } from "@/components/motion";

/**
 * Layered breakdowns shown on service pages, top layer first.
 * TODO: the PNGs in public/images/exploded/ are drawn placeholders. Replace each
 * with a transparent PNG of the real part (same file name, same canvas size).
 */
export const explodedViews: Record<string, { title: string; intro: string; layers: ExplodedLayer[] }> = {
  "aluminium-windows": {
    title: "Inside an aluminium window",
    intro: "Each window is built up from a frame, a gasket that seals the glass, the glass itself and the hardware that operates it.",
    layers: [
      { src: "/images/exploded/aluminium-windows/hardware.png", label: "Hardware", note: "Handle, lock and hinges" },
      { src: "/images/exploded/aluminium-windows/glass.png", label: "Glass", note: "Glazing panel" },
      { src: "/images/exploded/aluminium-windows/gasket.png", label: "Gasket", note: "Seals the glass to the frame" },
      { src: "/images/exploded/aluminium-windows/frame.png", label: "Aluminium frame", note: "Outer frame and mullion" },
    ],
  },
  "acp-cladding": {
    title: "Inside an ACP sheet",
    intro: "An aluminium composite panel is a core sandwiched between two aluminium skins, with a finish coat on the face.",
    layers: [
      { src: "/images/exploded/acp-cladding/coating.png", label: "Finish coat", note: "Colour and weather protection" },
      { src: "/images/exploded/acp-cladding/skin-front.png", label: "Aluminium skin", note: "Front face" },
      { src: "/images/exploded/acp-cladding/core.png", label: "Core", note: "Between the two skins" },
      { src: "/images/exploded/acp-cladding/skin-back.png", label: "Aluminium skin", note: "Back face" },
    ],
  },
};
