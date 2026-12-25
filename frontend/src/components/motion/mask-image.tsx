import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { DURATION, EASE, VIEWPORT, fadeOnly, usePrefersReducedMotion } from "./ease";

type Phase = "cached" | "loading" | "loaded";

/**
 * An image that waits on a soft shimmer, then sharpens into place
 * (blur 12px and scale 1.06 to sharp at 1). Already-cached images appear at once.
 *
 * reveal="frame" also wipes the frame open from top to bottom when it enters view.
 */
export function MaskImage({
  className,
  frameClassName,
  reveal = "fade",
  onLoad,
  onError,
  ...image
}: ImgHTMLAttributes<HTMLImageElement> & {
  frameClassName?: string;
  reveal?: "fade" | "frame";
}) {
  const reduced = usePrefersReducedMotion();
  const element = useRef<HTMLImageElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");

  // Server markup and hydration both start at "loading"; decide on the client.
  useLayoutEffect(() => {
    const img = element.current;
    if (img?.complete && img.naturalWidth > 0) setPhase("cached");
  }, [image.src]);

  const sharp = { opacity: 1, scale: 1, filter: "blur(0px)" };
  const soft = { opacity: 0, scale: 1.06, filter: "blur(12px)" };
  const target = phase === "loading" ? soft : sharp;

  const inner = (
    <motion.span
      className="mask-image-inner"
      initial={false}
      animate={target}
      transition={fadeOnly(
        { duration: phase === "cached" ? 0 : DURATION.slow, ease: EASE },
        reduced,
      )}
    >
      <img
        {...image}
        ref={element}
        className={className}
        onLoad={(event) => {
          setPhase((now) => (now === "cached" ? now : "loaded"));
          onLoad?.(event);
        }}
        onError={(event) => {
          setPhase("loaded");
          onError?.(event);
        }}
      />
    </motion.span>
  );

  if (reveal === "frame")
    return (
      // The wrapper watches the viewport: a fully clipped element never counts as visible.
      <motion.span
        className={"mask-image " + (frameClassName ?? "")}
        data-loaded={phase !== "loading"}
        initial="hidden"
        whileInView="shown"
        viewport={VIEWPORT}
      >
        <motion.span
          className="mask-image-clip"
          variants={{
            hidden: { clipPath: "inset(0% 0% 100% 0%)" },
            shown: { clipPath: "inset(0% 0% 0% 0%)" },
          }}
          transition={fadeOnly({ duration: DURATION.slower, ease: EASE }, reduced)}
        >
          {inner}
        </motion.span>
      </motion.span>
    );

  return (
    <span className={"mask-image " + (frameClassName ?? "")} data-loaded={phase !== "loading"}>
      {inner}
    </span>
  );
}
