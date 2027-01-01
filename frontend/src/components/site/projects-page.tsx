import { Link } from "@tanstack/react-router";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { ArrowLeft, ArrowRight, LayoutGrid, List, MessageCircle } from "lucide-react";
import { lazy, Suspense, useRef, useState } from "react";
import {
  BlueprintReveal,
  DimensionLine,
  EASE,
  GlassDoors,
  Reveal,
  SplitText,
  useFinePointer,
  usePrefersReducedMotion,
  useZoomLanding,
} from "@/components/motion";
import { ProjectGrid } from "@/components/ui/clients-showcase";
import {
  listedProjects,
  projectAlt,
  projectBlueprint,
  projectPhoto,
  type ClientProject,
} from "@/lib/platform/projects";
import { company } from "@/lib/platform/data";
import { ContactCTA, PublicLayout } from "./layout";
import { useImageResolver, useManagedImageUrl } from "./managed-image";

// Leaflet only loads on this page, and only in the browser.
const ProjectsMap = lazy(() => import("./projects-map"));
const featured = listedProjects.find((project) => project.slug === "apcpdcl") ?? listedProjects[0]!;

/**
 * Rows of project names. On hover the row slides right, its number turns amber,
 * and a preview photo follows the cursor with a little lag, tilting with its speed.
 */
function ProjectHoverList({ projects }: { projects: readonly ClientProject[] }) {
  const image = useImageResolver();
  const [hovered, setHovered] = useState<ClientProject | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const followX = useSpring(x, { stiffness: 160, damping: 22, mass: 0.6 });
  const followY = useSpring(y, { stiffness: 160, damping: 22, mass: 0.6 });
  const speed = useVelocity(followX);
  const rotate = useTransform(speed, [-1600, 0, 1600], [-7, 0, 7], { clamp: true });
  return (
    <div
      className="project-list"
      onPointerMove={(event) => {
        x.set(event.clientX);
        y.set(event.clientY);
      }}
      onPointerLeave={() => setHovered(null)}
    >
      <ol>
        {projects.map((project, i) => (
          <li key={project.slug}>
            <Link
              to="/projects/$slug"
              params={{ slug: project.slug }}
              className="project-list-row"
              data-active={hovered === project || undefined}
              onPointerEnter={() => setHovered(project)}
              onFocus={() => setHovered(null)}
            >
              <span className="project-list-index">{String(i + 1).padStart(2, "0")}</span>
              <span className="project-list-name">{project.name}</span>
              <span className="project-list-meta">{project.description}</span>
              <ArrowRight className="project-list-arrow" size={20} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
      <motion.div
        className="project-list-preview"
        aria-hidden="true"
        style={{ x: followX, y: followY, rotate }}
      >
        <AnimatePresence>
          {hovered && (
            <motion.img
              key={hovered.slug}
              src={image(projectPhoto(hovered))}
              alt=""
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.4, ease: EASE }}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export function ProjectsPage() {
  const image = useImageResolver();
  const fine = useFinePointer();
  const [view, setView] = useState<"grid" | "list">("grid");
  // Touch screens always get the card grid.
  const shown = fine ? view : "grid";
  return (
    <PublicLayout>
      <GlassDoors mode="page" />
      <section className="projects-hero" aria-labelledby="projects-title">
        <div className="projects-hero-copy">
          <p className="eyebrow">Our work</p>
          <div className="heading-with-dimension">
            <h1 id="projects-title">
              <SplitText text="Drawn, built, delivered." />
            </h1>
            <DimensionLine label="since 2007" />
          </div>
          <Reveal as="p" y={14} delay={0.3}>
            Elevations, glazing, ceilings and interiors we have completed for offices, showrooms,
            hospitals, banks and institutions across Andhra Pradesh and Telangana.
          </Reveal>
        </div>
        <BlueprintReveal
          className="projects-hero-media"
          src={image(projectPhoto(featured))}
          blueprint={projectBlueprint(featured)}
          alt={projectAlt(featured)}
          width={featured.width}
          height={featured.height}
          fetchPriority="high"
        />
      </section>

      <section className="clients-gallery" data-standalone aria-labelledby="clients-title">
        <header className="clients-gallery-heading">
          <div>
            <p className="clients-gallery-kicker">Project gallery</p>
            <h2 id="clients-title">All projects</h2>
          </div>
          {fine && (
            <div className="project-view-toggle" role="group" aria-label="Project layout">
              {(
                [
                  ["grid", "Grid", LayoutGrid],
                  ["list", "List", List],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  onClick={() => setView(value)}
                >
                  {view === value && (
                    <motion.span
                      layoutId="project-view-pill"
                      className="project-view-pill"
                      transition={{ duration: 0.5, ease: EASE }}
                    />
                  )}
                  <Icon size={16} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
          )}
        </header>
        {shown === "grid" ? (
          <ProjectGrid projects={listedProjects} />
        ) : (
          <ProjectHoverList projects={listedProjects} />
        )}
      </section>

      <Suspense fallback={<div className="projects-map-section" aria-hidden="true" />}>
        <ProjectsMap />
      </Suspense>
      <ContactCTA />
    </PublicLayout>
  );
}

export function ProjectDetailPage({ project }: { project: ClientProject }) {
  const reduced = usePrefersReducedMotion();
  const hero = useRef<HTMLDivElement>(null);
  const key = "project-" + project.slug;
  const photo = useManagedImageUrl(projectPhoto(project));
  const hidden = useZoomLanding(key, hero, { src: photo, launchOnLeave: true });
  // Match by slug: on the client the loader data is a copy, not the same object.
  const index = listedProjects.findIndex((item) => item.slug === project.slug);
  const previous = listedProjects[(index - 1 + listedProjects.length) % listedProjects.length]!;
  const following = listedProjects[(index + 1) % listedProjects.length]!;
  const whatsapp =
    `https://wa.me/91${company.whatsapp}?text=` +
    encodeURIComponent(`Hello, I saw the ${project.name} project on your website and would like to discuss a similar project.`);
  return (
    <PublicLayout>
      <article className="project-detail">
        <nav className="project-detail-crumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link> / <Link to="/projects">Our Work</Link> / {project.name}
        </nav>
        <div
          ref={hero}
          className="project-detail-hero"
          style={{
            aspectRatio: `${project.width} / ${project.height}`,
            ...(hidden ? { visibility: "hidden" } : {}),
          }}
        >
          <img
            src={photo}
            alt={projectAlt(project)}
            width={project.width}
            height={project.height}
            fetchPriority="high"
          />
        </div>
        <motion.div
          className="project-detail-copy"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.35 }}
        >
          <p className="eyebrow">Completed project</p>
          <h1>{project.name}</h1>
          {project.description && <p className="project-detail-meta">{project.description}</p>}
          <div className="project-detail-actions">
            <Link className="catalogue-button" to="/quote">
              Get a quote for a similar project <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={16} aria-hidden="true" /> Ask on WhatsApp
            </a>
          </div>
        </motion.div>
        <nav className="project-detail-pager" aria-label="More projects">
          <Link
            to="/projects/$slug"
            params={{ slug: previous.slug }}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            <span>
              <small>Previous</small> {previous.name}
            </span>
          </Link>
          <Link to="/projects">All projects</Link>
          <Link to="/projects/$slug" params={{ slug: following.slug }}>
            <span>
              <small>Next</small> {following.name}
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </nav>
      </article>
      <ContactCTA />
    </PublicLayout>
  );
}
