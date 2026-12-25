import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, type ReactNode } from "react";
import { usePrefersReducedMotion } from "./ease";

export type ExplodedLayer = { src: string; label: string; note?: string };

/** Scroll position → how far apart the layers are: together, apart, hold, together. */
const spread = [0, 0.14, 0.42, 0.68, 0.92, 1];
const apart = [0, 0, 1, 1, 0, 0];

/**
 * A pinned section where stacked transparent layers (top layer first) separate
 * as you scroll, each with a label whose leader line draws in, then close back
 * into one assembly. Reduced motion shows the layers apart, without pinning.
 */
export function ExplodedView({
  layers,
  heading,
  children,
}: {
  layers: ExplodedLayer[];
  heading: ReactNode;
  children?: ReactNode;
}) {
  const section = useRef<HTMLElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const separation = useTransform(scrollYProgress, spread, apart);
  const labels = useTransform(scrollYProgress, [0.3, 0.44, 0.64, 0.74], [0, 1, 1, 0]);
  return (
    <section ref={section} className="exploded" data-static={reduced || undefined}>
      <div className="exploded-stage">
        <div className="exploded-copy">
          {heading}
          {children}
        </div>
        <div className="exploded-figure">
          <div className="exploded-stack" aria-hidden="true">
            {layers.map((layer, i) => (
              <Layer
                key={layer.src}
                layer={layer}
                offset={(layers.length - 1) / 2 - i}
                separation={separation}
                still={reduced}
              />
            ))}
          </div>
          <ol className="exploded-labels">
            {layers.map((layer, i) => (
              <Label
                key={layer.src}
                layer={layer}
                offset={(layers.length - 1) / 2 - i}
                separation={separation}
                progress={labels}
                still={reduced}
              />
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// The stack is tilted back 56°, so a layer lifted by z rises on screen by z·sin(56°).
const lift = Math.sin((56 * Math.PI) / 180);
const gap = "var(--exploded-gap)";

function Layer({
  layer,
  offset,
  separation,
  still,
}: {
  layer: ExplodedLayer;
  offset: number;
  separation: MotionValue<number>;
  still: boolean;
}) {
  const z = useTransform(separation, (s) => `calc(${gap} * ${offset * (still ? 1 : s)})`);
  return (
    <motion.img
      className="exploded-layer"
      src={layer.src}
      alt=""
      loading="lazy"
      decoding="async"
      style={{ translateZ: z }}
    />
  );
}

function Label({
  layer,
  offset,
  separation,
  progress,
  still,
}: {
  layer: ExplodedLayer;
  offset: number;
  separation: MotionValue<number>;
  progress: MotionValue<number>;
  still: boolean;
}) {
  const y = useTransform(
    separation,
    (s) => `calc(${gap} * ${-offset * lift * (still ? 1 : s)})`,
  );
  const opacity = useTransform(progress, (p) => (still ? 1 : p));
  const draw = useTransform(progress, (p) => (still ? 1 : p));
  return (
    <motion.li className="exploded-label" style={{ y, opacity }}>
      <svg viewBox="0 0 80 2" preserveAspectRatio="none" aria-hidden="true">
        <motion.path d="M80 1H0" vectorEffect="non-scaling-stroke" style={{ pathLength: draw }} />
      </svg>
      <span>
        <strong>{layer.label}</strong>
        {layer.note && <small>{layer.note}</small>}
      </span>
    </motion.li>
  );
}
