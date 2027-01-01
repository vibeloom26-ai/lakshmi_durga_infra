import { Link, useLocation } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import {
  ArrowUpRight,
  Facebook,
  FileText,
  Instagram,
  Linkedin,
  Link2,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  X,
  Youtube,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { company } from "@/lib/platform/data";
import logo from "@/assets/company-logo.asset.json";
import { ManagedImage } from "./managed-image";
import { defaultFooter, useFooterSettings } from "@/lib/platform/footer-settings";
import { useCompanySections } from "@/lib/platform/company-sections";
import { serviceCategories } from "@/lib/platform/service-showcase";
import {
  EASE,
  Magnetic,
  Reveal,
  ScrollProgress,
  SplitText,
  scrollToSection,
  useGlassEdges,
} from "@/components/motion";

type NavItem = {
  label: string;
  to: "/" | "/projects" | "/3d" | "/products";
  /** A section of the landing page, reached by smooth scrolling. */
  hash?: "about" | "contact";
};
const navItems: readonly NavItem[] = [
  { label: "Home", to: "/" },
  { label: "About Us", to: "/", hash: "about" },
  { label: "Our Work", to: "/projects" },
  { label: "3D", to: "/3d" },
  { label: "Products", to: "/products" },
  { label: "Contact", to: "/", hash: "contact" },
];

/**
 * A navbar or footer link. On the landing page, Home, About Us and Contact glide
 * to their section; from another page they open the landing page at that section.
 */
function SiteLink({
  item,
  className,
  onNavigate,
  children,
  ...events
}: {
  item: NavItem;
  className?: string;
  onNavigate?: () => void;
  children?: ReactNode;
  onPointerEnter?: (event: React.PointerEvent<HTMLAnchorElement>) => void;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const pathname = useLocation({ select: (location) => location.pathname });
  return (
    <Link
      to={item.to}
      {...(item.hash ? { hash: item.hash } : {})}
      hashScrollIntoView={false}
      // Active styling comes from the page, not from the router (all three share "/").
      activeOptions={{ exact: true, includeHash: true }}
      activeProps={{ className: "" }}
      className={className}
      {...events}
      onClick={(event) => {
        onNavigate?.();
        if (pathname !== "/" || item.to !== "/") return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        scrollToSection(item.hash ?? null);
      }}
    >
      {children ?? item.label}
    </Link>
  );
}

/**
 * The navbar stays out of the way while the hero walkthrough fills the screen,
 * fades in once it has been scrolled past, and then stays for the rest of the page.
 * Until then the menu button on the right opens the slide-in navigation.
 */
function useHeaderState(menuOpen: boolean, overlayHero: boolean) {
  const { scrollY } = useScroll();
  const [state, setState] = useState({
    glass: false,
    hidden: overlayHero,
    overWalk: overlayHero,
  });
  const update = useCallback(
    (now: number) => {
      const walk = document.querySelector(".walk");
      const overWalk = walk ? walk.getBoundingClientRect().bottom > 96 : false;
      const hidden = !menuOpen && overWalk;
      const glass = now > 40;
      setState((before) =>
        before.glass === glass && before.hidden === hidden && before.overWalk === overWalk
          ? before
          : { glass, hidden, overWalk },
      );
    },
    [menuOpen],
  );
  useMotionValueEvent(scrollY, "change", update);
  useEffect(() => update(window.scrollY), [update]);
  return state;
}
export function Brand() {
  return (
    <div className="brand">
      <ManagedImage className="company-logo" source={logo.url} alt="Lakshmi Durga company logo" />
      <div>
        <div className="brand-name">LAKSHMI DURGA</div>
        <div className="brand-sub">INFRASTRUCTURE</div>
      </div>
    </div>
  );
}

const socialLinks = [
  ["instagram", "Instagram", Instagram],
  ["facebook", "Facebook", Facebook],
  ["youtube", "YouTube", Youtube],
  ["linkedin", "LinkedIn", Linkedin],
  ["other", "Other social profile", Link2],
] as const;

/**
 * Phones only: Call, WhatsApp and Get Quote slide up from the bottom once the
 * hero has been passed, and step aside while the footer is on screen.
 */
function MobileActionBar() {
  const { scrollY } = useScroll();
  const { contact } = useCompanySections();
  const [shown, setShown] = useState(false);
  const update = useCallback(() => {
    const walk = document.querySelector(".walk");
    const footer = document.querySelector(".footer");
    const pastHero = walk ? walk.getBoundingClientRect().bottom < innerHeight * 0.4 : scrollY.get() > 240;
    const footerVisible = footer ? footer.getBoundingClientRect().top < innerHeight - 20 : false;
    setShown(pastHero && !footerVisible);
  }, [scrollY]);
  useMotionValueEvent(scrollY, "change", update);
  useEffect(update, [update]);
  const whatsapp = contact.whatsapp.replace(/\D/g, "");
  return (
    <motion.nav
      className="mobile-action-bar"
      aria-label="Quick contact"
      inert={!shown}
      initial={false}
      animate={{ y: shown ? "0%" : "120%" }}
      transition={{ duration: 0.6, ease: EASE }}
    >
      <a href={"tel:+91" + contact.primaryPhone}>
        <Phone size={18} aria-hidden="true" /> Call
      </a>
      <a
        href={"https://wa.me/" + (whatsapp.length === 10 ? "91" : "") + whatsapp}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle size={18} aria-hidden="true" /> WhatsApp
      </a>
      <Link to="/quote" className="mobile-action-bar-quote">
        <FileText size={18} aria-hidden="true" /> Get Quote
      </Link>
    </motion.nav>
  );
}

function Footer() {
  const { data } = useFooterSettings();
  const footer = data?.footer ?? defaultFooter;
  const { contact } = useCompanySections();
  const whatsapp = contact.whatsapp.replace(/\D/g, "");
  const phones = [contact.primaryPhone, contact.secondaryPhone].filter(Boolean);
  return (
    <footer className="footer">
      <Reveal className="footer-grid" y={24}>
        <div className="footer-brand">
          <Brand />
          <p>{footer.tagline}</p>
        </div>
        <nav aria-label="Quick links">
          <h2>Quick links</h2>
          <ul>
            {navItems.map((item) => (
              <li key={item.label}>
                <SiteLink item={item} />
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2>Our services</h2>
          <ul>
            {serviceCategories.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Contact</h2>
          <ul className="footer-contact">
            <li>
              <MapPin size={15} aria-hidden="true" />
              <span>{contact.address}</span>
            </li>
            {phones.map((phone) => (
              <li key={phone}>
                <Phone size={15} aria-hidden="true" />
                <a href={"tel:+91" + phone}>+91 {phone}</a>
              </li>
            ))}
            <li>
              <MessageCircle size={15} aria-hidden="true" />
              <a
                href={"https://wa.me/" + (whatsapp.length === 10 ? "91" : "") + whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp us
              </a>
            </li>
          </ul>
        </div>
      </Reveal>
      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} {footer.copyright}
        </span>
        <div className="footer-social-icons">
          {socialLinks.map(([key, label, Icon]) =>
            footer.socials[key] ? (
              <a
                key={key}
                href={footer.socials[key]}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visit our ${label} profile (opens in a new tab)`}
              >
                <Icon size={17} aria-hidden="true" />
              </a>
            ) : null,
          )}
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({
  children,
  overlayHero = false,
  hideFooter = false,
}: {
  children: ReactNode;
  /** The page opens on the full-screen walkthrough, so no space is kept for the navbar. */
  overlayHero?: boolean;
  hideFooter?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const { pathname } = useLocation();
  useGlassEdges();
  const header = useHeaderState(open, overlayHero);
  // The slide-in navigation belongs to the walkthrough on wide screens; do not leave it open.
  useEffect(() => {
    if (!header.overWalk) setOpen(false);
  }, [header.overWalk]);
  const activeLabel =
    pathname === "/"
      ? "Home"
      : pathname.startsWith("/projects")
        ? "Our Work"
        : pathname.startsWith("/products")
          ? "Products"
          : pathname === "/3d"
            ? "3D"
            : null;
  const underlined = hovered ?? activeLabel;
  return (
    <>
      <motion.header
        className="site-nav"
        data-glass={header.glass || open}
        data-drawer={header.overWalk}
        inert={header.hidden}
        initial={false}
        animate={{ opacity: header.hidden ? 0 : 1 }}
        transition={{ duration: 0.6, ease: EASE }}
        style={{ pointerEvents: header.hidden ? "none" : undefined }}
      >
        <span className="site-nav-glass" aria-hidden="true" />
        <Link to="/" aria-label="Lakshmi Durga Infrastructure home">
          <Brand />
        </Link>
        {open && (
          <button
            type="button"
            className="mobile-nav-backdrop"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          />
        )}
        <nav
          className={`nav-links ${open ? "open" : ""}`}
          aria-label="Main navigation"
          onPointerLeave={() => setHovered(null)}
        >
          <div className="mobile-nav-header">
            <Brand />
            <button type="button" aria-label="Close navigation" onClick={() => setOpen(false)}>
              <X size={20} />
            </button>
          </div>
          {navItems.map((item) => (
            <SiteLink
              key={item.label}
              item={item}
              className={activeLabel === item.label ? "active" : ""}
              onNavigate={() => setOpen(false)}
              onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(item.label)}
              onFocus={() => setHovered(item.label)}
              onBlur={() => setHovered(null)}
            >
              {item.label}
              {underlined === item.label && (
                <motion.span
                  layoutId="nav-underline"
                  className="nav-underline"
                  transition={{ duration: 0.55, ease: EASE }}
                />
              )}
            </SiteLink>
          ))}
        </nav>
        <Magnetic className="nav-cta">
          <Button asChild variant="hero">
            <Link to="/book-consultation">
              Book a Consultation <ArrowUpRight />
            </Link>
          </Button>
        </Magnetic>
        <Button
          className="mobile-menu"
          variant="ghost"
          size="icon"
          aria-label="Toggle navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </Button>
        <ScrollProgress />
      </motion.header>
      {overlayHero && header.overWalk && (
        <button
          type="button"
          className="walk-menu"
          aria-label="Open navigation"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <span>Menu</span>
          <Menu size={20} />
        </button>
      )}
      {!overlayHero && <div className="site-nav-spacer" aria-hidden="true" />}
      <main>{children}</main>
      {!hideFooter && <Footer />}
      <MobileActionBar />
      <a
        className="whatsapp"
        href={`https://wa.me/91${company.whatsapp}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Contact Lakshmi Durga Interiors on WhatsApp"
      >
        <MessageCircle size={24} />
      </a>
    </>
  );
}
export function PageHeader({
  title,
  kicker,
  description,
}: {
  title: string;
  kicker: string;
  description: string;
}) {
  return (
    <div className="page-header">
      <Reveal className="breadcrumb" y={12}>
        <Link to="/">Home</Link> / {kicker}
      </Reveal>
      <Reveal className="eyebrow text-primary" y={12} delay={0.05}>
        {kicker}
      </Reveal>
      <h1 className="page-title">
        <SplitText text={title} delay={0.1} />
      </h1>
      <Reveal as="p" y={16} delay={0.35}>
        {description}
      </Reveal>
    </div>
  );
}
export function ContactCTA() {
  return (
    <section className="cta-band">
      <Reveal>
        <div className="eyebrow text-primary mb-4">Let’s create something beautiful</div>
        <h2>
          <SplitText text="Your space. Our next conversation." />
        </h2>
        <p className="text-xs text-muted-foreground">
          Tell us what you have in mind. We’ll explore the possibilities together.
        </p>
      </Reveal>
      <div className="cta-band-actions">
        <Magnetic>
          <Button asChild variant="hero">
            <Link to="/quote">
              Get a Quote <ArrowUpRight />
            </Link>
          </Button>
        </Magnetic>
        <Link className="cta-band-secondary" to="/book-consultation">
          Book a consultation
        </Link>
      </div>
    </section>
  );
}
