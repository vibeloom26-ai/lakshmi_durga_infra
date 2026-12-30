import { animate, motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DimensionLine, EASE, SplitText, scrollToY, usePrefersReducedMotion } from "@/components/motion";
import { workProcess, type WorkStepIcon } from "@/lib/platform/work-process";

// Single-stroke icons (24 × 24), so each one can draw itself.
const icons: Record<WorkStepIcon, string[]> = {
  consult: ["M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 20.5l1.7-5A8.4 8.4 0 1 1 21 11.5Z", "M8.5 11.5h7", "M8.5 8.5h4"],
  measure: ["M3.5 16.5 16.5 3.5l4 4-13 13Z", "M7 13l2 2", "M10 10l2 2", "M13 7l2 2"],
  design: ["M12 2.5 2.5 7.5l9.5 5 9.5-5Z", "M2.5 12l9.5 5 9.5-5", "M2.5 16.5l9.5 5 9.5-5"],
  fabricate: ["M14.5 12.5 6 21a2.1 2.1 0 0 1-3-3l8.5-8.5", "M12 9l2.5-2.5 3 3L15 12", "M14.5 6.5 17 4l3 3-2.5 2.5"],
  install: ["M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9Z"],
  // A key: round bow, shaft and two teeth.
  handover: ["M11 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z", "M11 12h10", "M17.5 12v3", "M21 12v2.5", "M7 12h.01"],
};

/** The part of the section's scroll over which the line draws. */
const LINE_START = 0.04;
const LINE_END = 0.86;

function StepNumber({ value, reached }: { value: number; reached: boolean }) {
  const node = useRef<HTMLSpanElement>(null);
  const counted = useRef(false);
  useEffect(() => {
    if (!reached || counted.current || !node.current) return;
    counted.current = true;
    const element = node.current;
    const controls = animate(0, value, {
      duration: 0.7,
      ease: EASE,
      onUpdate: (n) => (element.textContent = String(Math.round(n)).padStart(2, "0")),
    });
    return () => controls.stop();
  }, [reached, value]);
  return (
    <span ref={node} className="work-step-number">
      {String(value).padStart(2, "0")}
    </span>
  );
}

/**
 * How we work: the section pins while an amber line draws through the six steps.
 * Passed steps fill in with a tick, the current one lifts onto a panel, and any
 * step can be clicked (or chosen with the keyboard) to jump straight to it.
 */
export function WorkProcess() {
  const section = useRef<HTMLElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const count = workProcess.length;
  // The line reaches step i at i/(count-1) of the way; leave a little hold at the end.
  const line = useTransform(scrollYProgress, [LINE_START, LINE_END], [0, 1]);
  const drawn = useTransform(line, (value) => (reduced ? 1 : value));
  const [active, setActive] = useState(0);
  useMotionValueEvent(line, "change", (value) => {
    const next = Math.min(count - 1, Math.max(0, Math.round(value * (count - 1))));
    if (next !== active) setActive(next);
  });
  const finished = reduced || active === count - 1;

  // Scroll to the point where the line reaches step i.
  const jumpTo = (i: number) => {
    const element = section.current;
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY;
    const travel = element.offsetHeight - window.innerHeight;
    const progress = LINE_START + (LINE_END - LINE_START) * (i / (count - 1));
    scrollToY(top + travel * progress + 2, false);
  };

  return (
    <section
      ref={section}
      className="work-process"
      data-static={reduced || undefined}
      aria-labelledby="work-process-title"
    >
      <div className="work-process-stage">
        <header className="work-process-heading">
          <div>
            <p className="eyebrow">How we work</p>
            <h2 id="work-process-title">
              <SplitText text="From first visit to handover." />
            </h2>
          </div>
          {/* Phones: beside the title. Wider screens: spanning the timeline below. */}
          <DimensionLine className="work-process-dimension-compact" label={`${count} steps`} />
        </header>
        <div className="work-process-track">
          <DimensionLine className="work-process-dimension" label={`${count} steps`} />
          {/* Across the steps on wide screens, down the left edge on phones.
              The view box is 2 units thick, matching the 2px line, so stretching it
              along its length keeps the stroke crisp and pathLength exact. */}
          {([
            ["horizontal", "0 0 100 2", "M0 1H100"],
            ["vertical", "0 0 2 100", "M1 0V100"],
          ] as const).map(([direction, viewBox, d]) => (
            <svg
              key={direction}
              className={"work-process-line " + direction}
              viewBox={viewBox}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path className="work-process-line-base" d={d} />
              <motion.path d={d} style={{ pathLength: drawn }} />
            </svg>
          ))}
          <ol className="work-steps">
            {workProcess.map((step, i) => {
              const reached = reduced || i <= active;
              const current = !reduced && i === active;
              const done = reduced || i < active;
              return (
                <li
                  key={step.title}
                  className="work-step"
                  data-current={current || undefined}
                  data-done={done || undefined}
                  aria-current={current ? "step" : undefined}
                >
                  <span className="work-step-dot" aria-hidden="true">
                    <svg viewBox="0 0 12 12">
                      <path d="M3 6.2 5.1 8.3 9 4.2" />
                    </svg>
                  </span>
                  <svg className="work-step-icon" viewBox="0 0 24 24" aria-hidden="true">
                    {icons[step.icon].map((d) => (
                      <motion.path
                        key={d}
                        d={d}
                        initial={false}
                        animate={{ pathLength: reached ? 1 : 0 }}
                        transition={{ duration: 0.9, ease: EASE }}
                      />
                    ))}
                  </svg>
                  <StepNumber value={i + 1} reached={reached} />
                  <h3>
                    {reduced ? (
                      step.title
                    ) : (
                      // The button's hit area stretches over the whole step.
                      <button type="button" className="work-step-jump" onClick={() => jumpTo(i)}>
                        {step.title}
                      </button>
                    )}
                  </h3>
                  <p>{step.text}</p>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="work-process-cta" data-shown={finished || undefined}>
          <p>Ready to begin?</p>
          <Link to="/quote" className="work-process-cta-link">
            Get a quote <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link to="/book-consultation" className="work-process-cta-secondary">
            or book a consultation
          </Link>
        </div>
      </div>
    </section>
  );
}
