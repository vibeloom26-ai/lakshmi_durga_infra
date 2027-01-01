import {
  ArrowRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { motion, useInView, useScroll, useTransform } from "motion/react";
import { useCompanySections, type CompanySectionsData } from "@/lib/platform/company-sections";
import { sendRequest } from "@/lib/platform/workspace";
import { useLiveServices } from "@/lib/platform/live-services";
import {
  EASE,
  GlassDoors,
  Magnetic,
  NumberTicker,
  Reveal,
  RevealGroup,
  RevealItem,
  ScrollWords,
  SplitText,
  VIEWPORT,
  usePrefersReducedMotion,
} from "@/components/motion";
import { ManagedMaskImage } from "./managed-image";

/** Years count up; anything else (a place name) rises out of a mask. */
function Milestone({ title }: { title: string }) {
  if (/^\d{4}$/.test(title)) return <NumberTicker value={Number(title)} from={Number(title) - 25} />;
  return <SplitText text={title} />;
}

/** The journey timeline: a line that draws itself, with a dot per milestone. */
function Timeline({ count }: { count: number }) {
  return (
    <span className="company-timeline" aria-hidden="true">
      <svg viewBox="0 0 100 2" preserveAspectRatio="none">
        <motion.line
          x1="0"
          y1="1"
          x2="100"
          y2="1"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={VIEWPORT}
          transition={{ duration: 1.4, ease: EASE }}
        />
      </svg>
      {Array.from({ length: count }, (_, i) => (
        <motion.span
          key={i}
          className="company-timeline-dot"
          style={{ left: `${(100 / count) * i}%` }}
          initial={{ scale: 0, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.6, ease: EASE, delay: 0.25 + (1.1 / count) * i }}
        />
      ))}
    </span>
  );
}

/**
 * Portrait frame: wipes open top to bottom, drifts slowly inside its frame while
 * scrolling, and the amber corner brackets draw in once the photo is there.
 */
function Portrait({ src, alt }: { src: string; alt: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: frame, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-5%", "5%"]);
  const bracket = {
    initial: { pathLength: 0 },
    whileInView: { pathLength: 1 },
    viewport: VIEWPORT,
    transition: { duration: 0.8, ease: EASE, delay: 1.3 },
  } as const;
  return (
    <div className="company-portrait" ref={frame}>
      <div className="company-portrait-window">
        <motion.div className="company-portrait-drift" style={reduced ? {} : { y, scale: 1.12 }}>
          <ManagedMaskImage source={src} alt={alt} loading="lazy" decoding="async" reveal="frame" />
        </motion.div>
      </div>
      <svg className="company-bracket company-bracket-start" viewBox="0 0 24 24" aria-hidden="true">
        <motion.path d="M1 23V1H23" {...bracket} />
      </svg>
      <svg className="company-bracket company-bracket-end" viewBox="0 0 24 24" aria-hidden="true">
        <motion.path d="M23 1V23H1" {...bracket} />
      </svg>
    </div>
  );
}

function Field({
  label,
  note,
  children,
  floating = true,
}: {
  label: string;
  note?: string;
  children: ReactNode;
  /** Selects always show a value, so their label stays raised. */
  floating?: boolean;
}) {
  return (
    <label className="company-field" data-raised={!floating || undefined}>
      {children}
      <span className="company-field-label">
        {label} {note && <small>{note}</small>}
      </span>
      <span className="company-field-line" aria-hidden="true" />
    </label>
  );
}

function Enquiry({ contact, save }: { contact: CompanySectionsData["contact"]; save: boolean }) {
  const { services } = useLiveServices();
  const [state, setState] = useState<"idle" | "sending" | "ready">("idle");
  const [link, setLink] = useState<string>();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const message = contact.template.replace(
      /\{(name|phone|email|service|requirements)\}/g,
      (_, key: string) => String(data.get(key) ?? "").trim() || "Not provided",
    );
    const number = contact.whatsapp.replace(/\D/g, "");
    const url =
      "https://wa.me/" +
      (number.length === 10 ? "91" : "") +
      number +
      "?text=" +
      encodeURIComponent(message);
    setLink(url);
    setState("sending");
    // Also kept in the studio's enquiries. WhatsApp still opens if this fails.
    if (save)
      void sendRequest("enquiry", {
        name: data.get("name"),
        phone: data.get("phone"),
        email: data.get("email"),
        service: data.get("service"),
        message: data.get("requirements"),
      }).catch(() => undefined);
    // Let the check mark play first; browsers still treat this as the click's popup.
    setTimeout(() => {
      window.open(url, "_blank", "noopener,noreferrer");
      setState("ready");
    }, 650);
  }

  return (
    <form className="company-enquiry" onSubmit={submit}>
      <header>
        <MessageCircle aria-hidden="true" size={40} />
        <div>
          <h3>Start a Conversation</h3>
          <p>Connect with our team directly on WhatsApp.</p>
        </div>
      </header>
      <Field label="Your name">
        <input
          name="name"
          autoComplete="name"
          maxLength={120}
          required
          pattern=".*\S.*"
          placeholder=" "
        />
      </Field>
      <Field label="Phone number">
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          required
          pattern="\+?[0-9]{8,15}"
          maxLength={20}
          placeholder=" "
        />
      </Field>
      <Field label="Email address" note="(optional)">
        <input name="email" type="email" autoComplete="email" maxLength={254} placeholder=" " />
      </Field>
      <Field label="Interested in" floating={false}>
        <select name="service" defaultValue="">
          <option value="">Select a service</option>
          {services
            .filter((service) => service.published)
            .map((service) => (
              <option key={service.slug}>{service.name}</option>
            ))}
          <option>Other / Not Sure</option>
        </select>
      </Field>
      <Field label="Project requirements">
        <textarea
          name="requirements"
          rows={4}
          maxLength={1200}
          placeholder="Share your site, scope and preferred timeline."
        />
      </Field>
      <Magnetic className="company-submit" strength={0.2}>
        <button type="submit" data-state={state} disabled={state === "sending"}>
          {state === "sending" ? (
            <svg className="company-check" viewBox="0 0 24 24" aria-hidden="true">
              <motion.path
                d="M4 12.5L9.5 18L20 6"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.5, ease: EASE }}
              />
            </svg>
          ) : (
            <MessageCircle size={19} aria-hidden="true" />
          )}{" "}
          {state === "sending" ? "Opening WhatsApp" : "Continue on WhatsApp"}{" "}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </Magnetic>
      {state === "ready" && (
        <p role="status">
          We have received your details. To chat now, review the message in WhatsApp and send it.{" "}
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer">
              Open WhatsApp again
            </a>
          )}
        </p>
      )}
      <RevealGroup className="company-benefits" stagger={0.12}>
        <RevealItem as="span" y={14}>
          <Zap size={18} />
          Quick Response
        </RevealItem>
        <RevealItem as="span" y={14}>
          <Users size={18} />
          Expert Guidance
        </RevealItem>
        <RevealItem as="span" y={14}>
          <ShieldCheck size={18} />
          Project Support
        </RevealItem>
      </RevealGroup>
    </form>
  );
}

function ContactEntry({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <RevealItem className="company-contact-entry" y={14}>
      <span aria-hidden="true">{icon}</span>
      <dl>
        <dt>{title}</dt>
        <dd>{children}</dd>
      </dl>
    </RevealItem>
  );
}

export type CompanySectionPart = "about" | "proprietor" | "faq" | "contact";
const allParts: CompanySectionPart[] = ["about", "proprietor", "faq", "contact"];

export function CompanySections({
  preview,
  parts = allParts,
}: {
  preview?: CompanySectionsData;
  /** Which company blocks to render, so the home page can place them in its own order. */
  parts?: CompanySectionPart[];
}) {
  const live = useCompanySections();
  const show = (part: CompanySectionPart) => parts.includes(part);
  const { about, proprietor, faqs, contact } = preview ?? live;
  // The contact section opens with sliding glass doors the first time it comes into view.
  const contactSection = useRef<HTMLElement>(null);
  const contactSeen = useInView(contactSection, { once: true, amount: 0.3 });
  const [active, setActive] = useState<number | null>(0);
  const id = useId();

  return (
    <div className="company-story">
      {(show("about") || show("proprietor")) && (
        <div className="company-ivory">
          {show("about") && about.published && (
            <section
              className="company-wrap"
              id={preview ? undefined : "about"}
              aria-labelledby={id + "-about"}
            >
              <div className="company-opening">
                <div>
                  <p className="company-kicker">About us</p>
                  <h2 id={id + "-about"}>
                    <SplitText text={about.heading} by="line" />
                  </h2>
                </div>
                <ScrollWords className="company-reveal-copy" text={about.introduction} />
              </div>
              <div className="company-journey">
                <Reveal as="figure" y={40}>
                  <ManagedMaskImage
                    source={about.image}
                    alt="Architectural materials showroom concept"
                    loading="lazy"
                    decoding="async"
                  />
                  {about.image === "/images/company/journey.jpg" && (
                    <figcaption>Showroom concept illustration</figcaption>
                  )}
                </Reveal>
                <div>
                  <p className="company-kicker">Our journey</p>
                  <h3>
                    <SplitText text={about.journeyHeading} by="line" />
                  </h3>
                  <ScrollWords className="company-reveal-copy" text={about.journey} />
                  <dl className="company-milestones">
                    <Timeline count={about.milestones.length} />
                    {about.milestones.map((entry, i) => (
                      <div key={i}>
                        <dt>
                          <Milestone title={entry.title} />
                        </dt>
                        <Reveal as="dd" y={10} delay={0.3 + i * 0.15}>
                          {entry.detail}
                        </Reveal>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </section>
          )}
          {show("proprietor") && proprietor.published && (
            <section
              className="company-wrap company-proprietor"
              aria-labelledby={id + "-proprietor"}
            >
              {proprietor.portrait && (
                <Portrait src={proprietor.portrait} alt={proprietor.name} />
              )}
              <RevealGroup className="company-proprietor-copy" stagger={0.12} delay={0.2}>
                <RevealItem as="p" className="company-kicker" y={12}>
                  Meet our proprietor
                </RevealItem>
                <h2 id={id + "-proprietor"}>
                  <SplitText text="The vision behind our work." />
                </h2>
                <RevealItem as="p" className="company-person">
                  <strong>{proprietor.name}</strong>
                  <em>{proprietor.designation}</em>
                </RevealItem>
                <RevealItem as="p">{proprietor.biography}</RevealItem>
                <RevealItem as="p">
                  {[
                    proprietor.education,
                    ...proprietor.experience.map((entry) => entry.title + " · " + entry.detail),
                  ]
                    .filter(Boolean)
                    .join(" / ")}
                </RevealItem>
              </RevealGroup>
            </section>
          )}
        </div>
      )}
      {(show("faq") || show("contact")) && (
        <div className="company-espresso">
          {show("faq") && faqs.some((faq) => faq.published) && (
            <section className="company-wrap company-faq" aria-labelledby={id + "-faq"}>
              <div>
                <p className="company-kicker">FAQ</p>
                <h2 id={id + "-faq"}>
                  <SplitText text="Frequently Asked Questions" />
                </h2>
                <Reveal as="p" className="company-reveal-copy" y={14} delay={0.25}>
                  Find answers about our services, materials and project execution.
                </Reveal>
                <ManagedMaskImage
                  source="/images/company/materials.jpg"
                  alt="Travertine and timber samples with botanical shadows"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <RevealGroup className="company-questions" stagger={0.07} delay={0.1}>
                {faqs
                  .filter((faq) => faq.published)
                  .map((faq, index) => {
                    const open = active === index;
                    return (
                      <RevealItem className="company-question" key={index} y={14}>
                        <h3>
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-controls={id + "-answer-" + index}
                            data-open={open}
                            onClick={() => setActive(open ? null : index)}
                          >
                            {faq.question}
                            <motion.span
                              className="company-question-icon"
                              animate={{ rotate: open ? 45 : 0 }}
                              transition={{ duration: 0.5, ease: EASE }}
                              aria-hidden="true"
                            >
                              <Plus size={18} />
                            </motion.span>
                          </button>
                        </h3>
                        <motion.div
                          className="company-answer-motion"
                          id={id + "-answer-" + index}
                          aria-hidden={!open}
                          inert={!open}
                          initial={false}
                          animate={{ height: open ? "auto" : 0 }}
                          transition={{ duration: 0.8, ease: EASE }}
                        >
                          <motion.p
                            initial={false}
                            animate={open ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
                            transition={{ duration: 0.6, ease: EASE, delay: open ? 0.15 : 0 }}
                          >
                            {faq.answer}
                          </motion.p>
                        </motion.div>
                      </RevealItem>
                    );
                  })}
              </RevealGroup>
            </section>
          )}
          {show("contact") && (
            <section
              ref={contactSection}
              className="company-wrap company-contact"
              id={preview ? undefined : "contact"}
              aria-labelledby={id + "-contact"}
            >
              {!preview && <GlassDoors mode="section" open={contactSeen} />}
              <div>
                <p className="company-kicker">Get in touch</p>
                <h2 id={id + "-contact"}>
                  <SplitText text="Let’s build something extraordinary." />
                </h2>
                <Reveal as="p" y={14} delay={0.25}>
                  Tell us about your project and what you want your space to do.
                </Reveal>
                <RevealGroup className="company-contact-list" stagger={0.1} delay={0.2}>
                  <ContactEntry icon={<MapPin size={20} />} title="Visit our office">
                    {contact.address}
                  </ContactEntry>
                  <ContactEntry icon={<Phone size={20} />} title="Call us">
                    <a href={"tel:+91" + contact.primaryPhone}>+91 {contact.primaryPhone}</a>
                    {contact.secondaryPhone && (
                      <>
                        {" "}
                        ·{" "}
                        <a href={"tel:+91" + contact.secondaryPhone}>
                          +91 {contact.secondaryPhone}
                        </a>
                      </>
                    )}
                  </ContactEntry>
                  <ContactEntry icon={<Mail size={20} />} title="Email us">
                    <a href={"mailto:" + contact.email}>{contact.email}</a>
                  </ContactEntry>
                  {contact.hours && (
                    <ContactEntry icon={<Clock size={20} />} title="Working hours">
                      {contact.hours}
                    </ContactEntry>
                  )}
                </RevealGroup>
                {contact.directions && (
                  <a
                    className="company-directions"
                    href={contact.directions}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Get directions <ArrowRight size={16} />
                  </a>
                )}
                <figure>
                  <ManagedMaskImage
                    source={contact.image}
                    alt="Studio reception concept"
                    loading="lazy"
                    decoding="async"
                  />
                  {contact.image === "/images/company/office.jpg" && (
                    <figcaption>Studio concept illustration</figcaption>
                  )}
                </figure>
              </div>
              <Enquiry contact={contact} save={!preview} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
