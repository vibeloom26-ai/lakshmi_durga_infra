import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { usePrefersReducedMotion } from "./ease";

function Word({
  word,
  progress,
  from,
  to,
}: {
  word: string;
  progress: MotionValue<number>;
  from: number;
  to: number;
}) {
  const opacity = useTransform(progress, [from, to], [0.15, 1]);
  return (
    <motion.span className="scroll-word" style={{ opacity }}>
      {word}
    </motion.span>
  );
}

/**
 * A paragraph whose words brighten from 15% to full opacity as it is read past
 * (scroll-linked). Reduced motion shows the plain paragraph.
 */
export function ScrollWords({ text, className }: { text: string; className?: string }) {
  const element = useRef<HTMLParagraphElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({
    target: element,
    offset: ["start 88%", "end 52%"],
  });
  const words = text.split(/\s+/).filter(Boolean);
  const span = 1 / words.length;
  return (
    <p ref={element} className={className} data-still={reduced || undefined}>
      <span className="sr-only">{text}</span>
      {words.map((word, index) => (
        <span key={index} aria-hidden="true">
          <Word
            word={word}
            progress={scrollYProgress}
            from={index * span}
            to={Math.min(1, (index + 1.6) * span)}
          />
          {index < words.length - 1 ? " " : null}
        </span>
      ))}
    </p>
  );
}
