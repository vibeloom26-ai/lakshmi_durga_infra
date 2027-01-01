import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { motion } from "motion/react";
import {
  DimensionLine,
  EASE,
  ExplodedView,
  RollingText,
  SplitText,
  isGliding,
  scrollToY,
  useMediaQuery,
  usePrefersReducedMotion,
} from "@/components/motion";
import {
  defaultFeaturedService,
  type ServiceImage,
  type ShowcaseService,
} from "@/lib/platform/service-showcase";
import { useLiveServices } from "@/lib/platform/live-services";
import { explodedViews } from "@/lib/platform/exploded-views";
import { ContactCTA, PageHeader, PublicLayout } from "./layout";
import { ManagedMaskImage, useImageResolver } from "./managed-image";

export function ServicePhoto({ photo }: { photo?: ServiceImage }) {
  const [failed, setFailed] = useState<string>();
  if (!photo || failed === photo.path)
    return <div className="service-image-placeholder">Photo pending approval</div>;
  return (
    <ManagedMaskImage
      source={photo.path}
      onError={() => setFailed(photo.path)}
      alt={photo.alt}
      loading="lazy"
      decoding="async"
      style={photo.crop ? { objectViewBox: "inset(" + photo.crop + ")" } : undefined}
    />
  );
}

// Scroll distance per slide; phones get a shorter pinned section.
const serviceScrollStep = 245;
const compactScrollStep = 170;
const mobileGalleryQuery = "(max-width: 768px)";
// One gesture moves one slide. Input is briefly locked while a slide changes; after
// that a fresh swipe or wheel notch is accepted straight away, while the fading
// momentum of the previous trackpad swipe is ignored.
const slideLock = 600;
const gestureGap = 160;
const minimumWheel = 30;
const minimumSwipe = 40;
const slideSeconds = 0.7;

export function ServicesShowcase({ standalone = false }: { standalone?: boolean }) {
  const Title = standalone ? "h1" : "h2";
  const image = useImageResolver();
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const stickyInset = useRef(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const reduced = usePrefersReducedMotion();
  const step = useMediaQuery(mobileGalleryQuery) ? compactScrollStep : serviceScrollStep;
  const { services, featured: configured, waiting, unavailable } = useLiveServices();
  const published = services.filter((service) => service.published);
  const featured =
    published.find((service) => service.slug === (configured ?? defaultFeaturedService)) ??
    published[0];
  const catalogue = featured
    ? [featured, ...published.filter((service) => service !== featured)]
    : [];
  const last = Math.max(0, catalogue.length - 1);
  const index = Math.min(activeIndex, last);
  const active = catalogue[index];
  // Keep the outgoing photo underneath so one image dissolves into the next.
  const [shown, setShown] = useState<{
    current?: ShowcaseService;
    outgoing?: ShowcaseService;
    direction: number;
  }>({ direction: 1 });
  if (active && active.slug !== shown.current?.slug) {
    const from = catalogue.findIndex((service) => service.slug === shown.current?.slug);
    setShown({
      current: active,
      ...(shown.current ? { outgoing: shown.current } : {}),
      direction: from < 0 || index >= from ? 1 : -1,
    });
  }
  const direction = shown.direction;
  const indexNow = useRef(index);
  indexNow.current = index;
  const lockedUntil = useRef(0);

  // The page scroll changes the selection, while each image frame stays in place.
  useEffect(() => {
    const root = section.current;
    const inner = stage.current;
    if (!root || !inner) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = matchMedia(mobileGalleryQuery);
    let frame = 0;
    function update() {
      frame = 0;
      if (motion.matches) return;
      const progress = Math.round(
        (stickyInset.current - root!.getBoundingClientRect().top) / step,
      );
      setActiveIndex(Math.max(0, Math.min(last, progress)));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    function measure() {
      // Let a tall mobile composition scroll into view before it pins.
      stickyInset.current = mobile.matches
        ? Math.min(0, window.innerHeight - inner!.offsetHeight)
        : 0;
      inner!.style.setProperty("--service-sticky-top", stickyInset.current + "px");
      schedule();
    }
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", measure);
    motion.addEventListener("change", measure);
    measure();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule);
      removeEventListener("resize", measure);
      motion.removeEventListener("change", measure);
      observer.disconnect();
    };
  }, [last, step]);

  // Have the neighbouring photos ready before scrolling reaches them.
  const upcoming = [catalogue[index + 1], catalogue[index + 2], catalogue[index - 1]]
    .flatMap((item) => (item?.cover ? image(item.cover.path) : []))
    .join("\n");
  useEffect(() => {
    if (!section.current || !upcoming) return;
    const paths = upcoming.split("\n");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        for (const path of paths) new Image().src = path;
        observer.disconnect();
      },
      { rootMargin: "600px" },
    );
    observer.observe(section.current);
    return () => observer.disconnect();
  }, [upcoming]);

  // Wheel, trackpad and vertical swipes while the gallery is pinned move one slide each.
  useEffect(() => {
    const root = section.current;
    if (!root || last === 0) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let lastWheel = -Infinity;
    let total = 0;
    let used = false;
    // The last two wheel speeds: momentum only ever fades, so a jump means a new swipe.
    let recent = [0, 0];
    let lastHeading = 0;
    let previousTop = root.getBoundingClientRect().top;
    let touch: { x: number; y: number; claimed: boolean } | null = null;
    const travel = last * step;
    const inside = (top: number) =>
      top <= stickyInset.current + 1 && top >= stickyInset.current - travel - 1;
    const slideTop = (slide: number) =>
      window.scrollY + root.getBoundingClientRect().top - stickyInset.current + slide * step;
    // Leaving is free at either end: the page simply carries on scrolling.
    const leaving = (heading: number) =>
      (heading < 0 && indexNow.current === 0) || (heading > 0 && indexNow.current === last);
    function go(heading: number) {
      const next = indexNow.current + heading;
      if (next < 0 || next > last || performance.now() < lockedUntil.current) return;
      lockedUntil.current = performance.now() + slideLock;
      setActiveIndex(next);
      scrollToY(slideTop(next));
    }
    function onWheel(event: WheelEvent) {
      if (reduce.matches || event.ctrlKey || isGliding()) return;
      const heading = Math.sign(event.deltaY);
      if (!heading || !inside(root!.getBoundingClientRect().top) || leaving(heading)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const delta =
        event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
      const speed = Math.abs(delta);
      const gap = event.timeStamp - lastWheel;
      const unlocked = performance.now() >= lockedUntil.current;
      // A mouse notch: a large, separate step (trackpads send small deltas every frame).
      const notch = speed >= 50 && gap >= 28;
      const rising = speed >= 10 && speed > Math.max(...recent) * 1.5;
      const fresh =
        gap > gestureGap || heading !== lastHeading || (unlocked && (notch || rising));
      if (fresh) {
        total = 0;
        used = false;
      }
      lastWheel = event.timeStamp;
      lastHeading = heading;
      recent = [recent[1]!, speed];
      if (used) return;
      total += delta;
      if (Math.abs(total) < minimumWheel || performance.now() < lockedUntil.current) return;
      used = true;
      go(heading);
    }
    // Free scrolling (a fling, the scrollbar) that runs into the gallery stops at its first
    // or last slide instead of sailing through several.
    function onScroll() {
      const top = root!.getBoundingClientRect().top;
      if (!reduce.matches && !isGliding() && inside(top) && !inside(previousTop)) {
        const fromAbove = previousTop > stickyInset.current;
        const slide = fromAbove ? 0 : last;
        setActiveIndex(slide);
        scrollToY(slideTop(slide));
        lockedUntil.current = performance.now() + slideLock;
        lastWheel = performance.now();
        used = true;
        previousTop = stickyInset.current - slide * step;
        return;
      }
      previousTop = top;
    }
    function onTouchStart(event: TouchEvent) {
      const point = event.touches[0];
      touch =
        event.touches.length === 1 && point && inside(root!.getBoundingClientRect().top)
          ? { x: point.clientX, y: point.clientY, claimed: false }
          : null;
    }
    function onTouchMove(event: TouchEvent) {
      const point = event.touches[0];
      if (!touch || !point || reduce.matches) return;
      const dy = touch.y - point.clientY;
      const dx = touch.x - point.clientX;
      if (!touch.claimed) {
        if (Math.abs(dy) < 6 || Math.abs(dy) < Math.abs(dx)) return;
        if (leaving(Math.sign(dy))) {
          touch = null;
          return;
        }
        touch.claimed = true;
      }
      if (event.cancelable) event.preventDefault();
    }
    function onTouchEnd(event: TouchEvent) {
      const point = event.changedTouches[0];
      const start = touch;
      touch = null;
      if (!start?.claimed || !point) return;
      const dy = start.y - point.clientY;
      if (Math.abs(dy) >= minimumSwipe) go(Math.sign(dy));
    }
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    return () => {
      window.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [last, step]);

  function select(next: number) {
    if (next < 0 || next > last || next === index) return;
    if (performance.now() < lockedUntil.current) return;
    lockedUntil.current = performance.now() + slideLock;
    setActiveIndex(next);
    const root = section.current;
    if (root && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      scrollToY(
        window.scrollY + root.getBoundingClientRect().top - stickyInset.current + next * step,
      );
    }
  }

  return (
    <>
      <section
        ref={section}
        className="services-showcase"
        aria-labelledby="services-showcase-title"
        style={{ "--service-travel": last * step + "px" } as CSSProperties}
      >
        <div ref={stage} className="services-showcase-inner">
          <div className="services-showcase-heading">
            <div>
              <p className="eyebrow">Our services</p>
              <div className="heading-with-dimension">
                <Title id="services-showcase-title">Solutions for every space.</Title>
                {catalogue.length > 0 && <DimensionLine label={`${catalogue.length} solutions`} />}
              </div>
            </div>
            <a href="#after-services">
              Skip gallery <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
          {waiting || unavailable ? (
            <p role="status">{waiting ? "Loading services..." : "Services could not be loaded."}</p>
          ) : active ? (
            <>
              <div
                className="services-composition"
                role="region"
                aria-label="Service gallery"
              >
                <div
                  className="service-central-media"
                  onTouchStart={(event) => {
                    if (!matchMedia(mobileGalleryQuery).matches) return;
                    const touch = event.touches[0];
                    touchStart.current =
                      event.touches.length === 1 && touch
                        ? { x: touch.clientX, y: touch.clientY }
                        : null;
                  }}
                  onTouchCancel={() => (touchStart.current = null)}
                  onTouchEnd={(event) => {
                    const start = touchStart.current;
                    const touch = event.changedTouches[0];
                    touchStart.current = null;
                    if (!start || !touch) return;
                    const x = touch.clientX - start.x;
                    const y = touch.clientY - start.y;
                    if (Math.abs(x) >= 42 && Math.abs(x) > Math.abs(y) * 1.4) {
                      select(index + (x < 0 ? 1 : -1));
                    }
                  }}
                >
                  {/* The outgoing photo drifts back while the next one wipes across it. */}
                  {shown.outgoing && shown.outgoing.slug !== active.slug && (
                    <motion.div
                      className="service-photo-layer"
                      data-service-photo={shown.outgoing.slug}
                      key={shown.outgoing.slug}
                      aria-hidden="true"
                      animate={
                        reduced ? { opacity: 0 } : { x: `${-7 * direction}%`, scale: 0.9 }
                      }
                      transition={{ duration: slideSeconds, ease: EASE }}
                    >
                      <ServicePhoto
                        {...(shown.outgoing.cover ? { photo: shown.outgoing.cover } : {})}
                      />
                    </motion.div>
                  )}
                  <motion.div
                    className="service-photo-layer"
                    data-service-photo={active.slug}
                    key={active.slug}
                    initial={
                      !shown.outgoing
                        ? false
                        : reduced
                          ? { opacity: 0 }
                          : {
                              clipPath:
                                direction > 0 ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)",
                            }
                    }
                    animate={{ opacity: 1, x: "0%", scale: 1, clipPath: "inset(0% 0% 0% 0%)" }}
                    transition={{ duration: reduced ? 0.4 : slideSeconds, ease: EASE }}
                  >
                    <ServicePhoto {...(active.cover ? { photo: active.cover } : {})} />
                  </motion.div>
                </div>
              </div>
              <div className="service-active-meta">
                <div className="service-active-copy" key={active.slug}>
                  <p className="service-caption-category">
                    <SplitText text={active.category} stagger={0.04} />
                  </p>
                  <h3>
                    <SplitText text={active.name} delay={0.08} stagger={0.06} />
                  </h3>
                  <p>
                    <SplitText text={active.description} delay={0.18} stagger={0.012} />
                  </p>
                </div>
                <div className="service-gallery-controls">
                  <button
                    type="button"
                    aria-label="Previous service"
                    aria-disabled={index === 0}
                    onClick={() => select(index - 1)}
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <span className="service-gallery-count" aria-live="polite">
                    <RollingText value={index + 1} direction={direction} /> / {catalogue.length}
                  </span>
                  <span
                    className="service-gallery-bar"
                    role="progressbar"
                    aria-label="Services gallery progress"
                    aria-valuemin={1}
                    aria-valuemax={catalogue.length}
                    aria-valuenow={index + 1}
                  >
                    <motion.span
                      initial={false}
                      animate={{ scaleX: (index + 1) / catalogue.length }}
                      transition={{ duration: 0.8, ease: EASE }}
                    />
                  </span>
                  <button
                    type="button"
                    aria-label="Next service"
                    aria-disabled={index === last}
                    onClick={() => select(index + 1)}
                  >
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p role="status">No services are currently published.</p>
          )}
        </div>
      </section>
      <div id="after-services" tabIndex={-1} />
    </>
  );
}

export function ShowcaseServiceDetail({ slug }: { slug: string }) {
  const { services, waiting, unavailable } = useLiveServices();
  const service = services.find((item) => item.slug === slug && item.published);
  const exploded = explodedViews[slug];
  const image = useImageResolver();
  if (waiting || unavailable || !service) {
    return (
      <PublicLayout>
        <section className="section">
          <h1>{waiting ? "Loading service…" : "Service unavailable"}</h1>
          <Link to="/services">Browse services</Link>
        </section>
      </PublicLayout>
    );
  }
  return (
    <PublicLayout>
      <PageHeader
        title={service.name}
        kicker={service.category}
        description={service.description}
      />
      <section className="section">
        <div className="container-wide">
          <div className="detail-grid">
            <div className="service-detail-photo">
              <ServicePhoto {...(service.cover ? { photo: service.cover } : {})} />
            </div>
            <div>
              <h2>What we offer</h2>
              {service.details !== service.description && <p>{service.details}</p>}
              <ul className="mt-4 list-disc space-y-2 pl-5">
                {service.offerings.map((offering, index) => (
                  <li key={index}>{offering}</li>
                ))}
              </ul>
              <Link
                className="catalogue-button service-quote"
                to="/"
                hash="contact"
                hashScrollIntoView={false}
              >
                Request a quote <ArrowRight size={16} />
              </Link>
            </div>
          </div>
          {service.gallery.length > 0 && (
            <div className="service-detail-gallery">
              {service.gallery.map((photo, index) => (
                <div className="service-detail-photo" key={index}>
                  <ServicePhoto photo={photo} />
                </div>
              ))}
            </div>
          )}
          <Link className="text-link mt-6" to="/services">
            Back to services <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      {exploded && (
        <ExplodedView
          layers={exploded.layers.map((layer) => ({ ...layer, src: image(layer.src) }))}
          heading={
            <>
              <p className="eyebrow">How it is made</p>
              <h2>{exploded.title}</h2>
            </>
          }
        >
          <p>{exploded.intro}</p>
        </ExplodedView>
      )}
      <ContactCTA />
    </PublicLayout>
  );
}
