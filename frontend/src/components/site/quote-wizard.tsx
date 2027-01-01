import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent } from "motion/react";
import { ArrowLeft, ArrowRight, Building2, Home, MessageCircle } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { EASE, RevealGroup, RevealItem, scrollToSection, usePrefersReducedMotion } from "@/components/motion";
import { sendRequest } from "@/lib/platform/workspace";
import { useCompanySections } from "@/lib/platform/company-sections";
import { useLiveServices } from "@/lib/platform/live-services";

type Answers = {
  property: "Commercial" | "Residential" | "";
  services: string[];
  area: number;
  city: string;
  name: string;
  phone: string;
};
const steps = ["Property type", "Services", "Area & city", "Your details"] as const;
const areaRange = { min: 100, max: 20000, step: 50 } as const;

/** The area readout glides to the new value instead of jumping. */
function AnimatedNumber({ value }: { value: number }) {
  const shown = useMotionValue(value);
  const [text, setText] = useState(value.toLocaleString("en-IN"));
  const reduced = usePrefersReducedMotion();
  useMotionValueEvent(shown, "change", (n) => setText(Math.round(n).toLocaleString("en-IN")));
  useEffect(() => {
    if (reduced) {
      shown.set(value);
      return;
    }
    const controls = animate(shown, value, { duration: 0.5, ease: EASE });
    return () => controls.stop();
  }, [value, reduced, shown]);
  return <span className="quote-area-number">{text}</span>;
}

/**
 * Four short steps that end in a WhatsApp message summarising every answer.
 * Steps slide in the direction of travel; the amber bar shows how far along it is.
 */
export function QuoteWizard() {
  const { contact } = useCompanySections();
  const { services } = useLiveServices();
  const names = services.filter((service) => service.published).map((service) => service.name);
  const reduced = usePrefersReducedMotion();
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<"idle" | "sending" | "done">("idle");
  const [link, setLink] = useState("");
  const [answers, setAnswers] = useState<Answers>({
    property: "",
    services: [],
    area: 1500,
    city: "",
    name: "",
    phone: "",
  });
  const update = (patch: Partial<Answers>) => {
    setError("");
    setAnswers((now) => ({ ...now, ...patch }));
  };

  // Move focus to the new step's question so keyboard and screen-reader users follow along.
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) {
      heading.current?.focus({ preventScroll: true });
      // A long step (the service list) can leave the next, shorter one above the screen.
      const wizard = document.getElementById(id + "-wizard");
      if (wizard && wizard.getBoundingClientRect().top < 0) scrollToSection(wizard.id);
    }
    moved.current = true;
  }, [step, id]);

  function problem() {
    if (step === 0 && !answers.property) return "Choose a property type to continue.";
    if (step === 1 && !answers.services.length) return "Choose at least one service.";
    if (step === 2 && !answers.city.trim()) return "Enter the city of the site.";
    if (step === 3 && !answers.name.trim()) return "Enter your name.";
    if (step === 3 && !/^\+?[0-9\s-]{8,16}$/.test(answers.phone.trim()))
      return "Enter a valid phone number.";
    return "";
  }
  function go(to: number) {
    if (to > step) {
      const issue = problem();
      if (issue) return setError(issue);
    }
    setError("");
    setDirection(to > step ? 1 : -1);
    setStep(to);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (step < steps.length - 1) return go(step + 1);
    const issue = problem();
    if (issue) return setError(issue);
    const message = [
      "Hello Lakshmi Durga Infrastructure, I would like a quote.",
      "",
      `Property type: ${answers.property}`,
      `Services: ${answers.services.join(", ")}`,
      `Approximate area: ${answers.area.toLocaleString("en-IN")} sq ft`,
      `City: ${answers.city.trim()}`,
      `Name: ${answers.name.trim()}`,
      `Phone: ${answers.phone.trim()}`,
    ].join("\n");
    const number = contact.whatsapp.replace(/\D/g, "");
    const url = `https://wa.me/${number.length === 10 ? "91" : ""}${number}?text=${encodeURIComponent(message)}`;
    setLink(url);
    setSent("sending");
    // Also kept in the studio's enquiries. WhatsApp still opens if this fails.
    void sendRequest("quote", {
      name: answers.name,
      phone: answers.phone,
      service: answers.services.join(", "),
      propertyType: answers.property,
      location: answers.city,
      size: `${answers.area.toLocaleString("en-IN")} sq ft`,
    }).catch(() => undefined);
    setTimeout(() => {
      window.open(url, "_blank", "noopener,noreferrer");
      setSent("done");
    }, 750);
  }

  const slide = {
    enter: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: `${8 * d}%` }),
    centre: { opacity: 1, x: "0%" },
    leave: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: `${-8 * d}%` }),
  };
  const toggleService = (name: string) =>
    update({
      services: answers.services.includes(name)
        ? answers.services.filter((item) => item !== name)
        : [...answers.services, name],
    });

  return (
    <form id={id + "-wizard"} className="quote-wizard" onSubmit={submit} noValidate aria-labelledby={id + "-title"}>
      <div className="quote-progress">
        <div
          className="quote-progress-bar"
          role="progressbar"
          aria-label="Quote steps completed"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={step + 1}
          aria-valuetext={`Step ${step + 1} of ${steps.length}: ${steps[step]}`}
        >
          <motion.span
            initial={false}
            animate={{ scaleX: (step + 1) / steps.length }}
            transition={{ duration: 0.7, ease: EASE }}
          />
        </div>
        <ol className="quote-progress-steps">
          {steps.map((name, i) => (
            <li key={name} data-done={i < step || undefined} data-current={i === step || undefined}>
              <span>{String(i + 1).padStart(2, "0")}</span> {name}
            </li>
          ))}
        </ol>
      </div>

      <div className="quote-viewport">
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          <motion.fieldset
            key={step}
            className="quote-step"
            custom={direction}
            variants={slide}
            initial="enter"
            animate="centre"
            exit="leave"
            transition={{ duration: 0.45, ease: EASE }}
          >
            <legend>
              <h2 id={id + "-title"} ref={heading} tabIndex={-1}>
                {
                  [
                    "What kind of property is it?",
                    "Which services do you need?",
                    "How large is the area, and where?",
                    "Where can we reach you?",
                  ][step]
                }
              </h2>
            </legend>

            {step === 0 && (
              <div className="quote-cards" role="radiogroup" aria-label="Property type">
                {(
                  [
                    ["Commercial", Building2, "Offices, showrooms, hospitals, banks and other commercial buildings."],
                    ["Residential", Home, "Homes, apartments and villas."],
                  ] as const
                ).map(([value, Icon, note]) => {
                  const checked = answers.property === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      className="quote-card"
                      onClick={() => update({ property: value })}
                      onKeyDown={(event) => {
                        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
                          event.preventDefault();
                          const other = value === "Commercial" ? "Residential" : "Commercial";
                          update({ property: other });
                          (event.currentTarget.parentElement?.querySelector(
                            `[data-value="${other}"]`,
                          ) as HTMLElement | null)?.focus();
                        }
                      }}
                      data-value={value}
                      tabIndex={checked || (!answers.property && value === "Commercial") ? 0 : -1}
                    >
                      {checked && (
                        <motion.span
                          layoutId="quote-card-highlight"
                          className="quote-card-highlight"
                          transition={{ duration: 0.55, ease: EASE }}
                        />
                      )}
                      <Icon size={30} aria-hidden="true" />
                      <strong>{value}</strong>
                      <small>{note}</small>
                    </button>
                  );
                })}
              </div>
            )}

            {step === 1 && (
              <RevealGroup className="quote-chips" stagger={0.035} inView={false}>
                {names.map((name) => {
                  const on = answers.services.includes(name);
                  return (
                    <RevealItem key={name} y={10}>
                      <button
                        type="button"
                        className="quote-chip"
                        aria-pressed={on}
                        onClick={() => toggleService(name)}
                      >
                        {name}
                      </button>
                    </RevealItem>
                  );
                })}
              </RevealGroup>
            )}

            {step === 2 && (
              <div className="quote-area">
                <label className="quote-area-label" htmlFor={id + "-area"}>
                  Approximate area
                  <span aria-hidden="true">
                    <AnimatedNumber value={answers.area} /> sq ft
                  </span>
                </label>
                <input
                  id={id + "-area"}
                  type="range"
                  min={areaRange.min}
                  max={areaRange.max}
                  step={areaRange.step}
                  value={answers.area}
                  aria-valuetext={`${answers.area.toLocaleString("en-IN")} square feet`}
                  onChange={(event) => update({ area: Number(event.target.value) })}
                  style={{
                    ["--fill" as string]: `${((answers.area - areaRange.min) / (areaRange.max - areaRange.min)) * 100}%`,
                  }}
                />
                <div className="quote-area-scale" aria-hidden="true">
                  <span>{areaRange.min.toLocaleString("en-IN")}</span>
                  <span>{areaRange.max.toLocaleString("en-IN")}+</span>
                </div>
                <label className="quote-field">
                  <span>City</span>
                  <input
                    value={answers.city}
                    autoComplete="address-level2"
                    maxLength={80}
                    placeholder="e.g. Vijayawada"
                    onChange={(event) => update({ city: event.target.value })}
                  />
                </label>
              </div>
            )}

            {step === 3 && (
              <div className="quote-details">
                <label className="quote-field">
                  <span>Your name</span>
                  <input
                    value={answers.name}
                    autoComplete="name"
                    maxLength={120}
                    onChange={(event) => update({ name: event.target.value })}
                  />
                </label>
                <label className="quote-field">
                  <span>Phone number</span>
                  <input
                    value={answers.phone}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={20}
                    onChange={(event) => update({ phone: event.target.value })}
                  />
                </label>
              </div>
            )}
          </motion.fieldset>
        </AnimatePresence>
      </div>

      <p className="quote-error" role="alert">
        {error}
      </p>

      <div className="quote-actions">
        {step > 0 ? (
          <button type="button" className="quote-back" onClick={() => go(step - 1)}>
            <ArrowLeft size={17} aria-hidden="true" /> Back
          </button>
        ) : (
          <span />
        )}
        <button type="submit" className="quote-next" disabled={sent === "sending"} data-state={sent}>
          {sent === "sending" ? (
            <svg className="quote-check" viewBox="0 0 24 24" aria-hidden="true">
              <motion.path
                d="M4 12.5 9.5 18 20 6"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.5, ease: EASE }}
              />
            </svg>
          ) : step === steps.length - 1 ? (
            <MessageCircle size={18} aria-hidden="true" />
          ) : null}
          {step < steps.length - 1
            ? "Continue"
            : sent === "sending"
              ? "Opening WhatsApp"
              : "Send on WhatsApp"}
          {step < steps.length - 1 && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </div>
      {sent === "done" && (
        <p className="quote-done" role="status">
          Your answers were sent to our team and are ready in WhatsApp. Review the message and send it to start a chat.{" "}
          <a href={link} target="_blank" rel="noopener noreferrer">
            Open WhatsApp again
          </a>
        </p>
      )}
    </form>
  );
}
