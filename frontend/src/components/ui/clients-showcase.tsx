import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useRef, type CSSProperties } from "react";
import { motion } from "motion/react";
import {
  BlueprintReveal,
  CursorArea,
  DimensionLine,
  EASE,
  SplitText,
  VIEWPORT,
  fadeOnly,
  launchZoom,
  useMediaQuery,
  usePrefersReducedMotion,
  useZoomLanding,
} from "@/components/motion";
import {
  listedProjects,
  projectAlt,
  projectBlueprint,
  projectPhoto,
  trustedClients,
  type ClientProject,
} from "@/lib/platform/projects";
import { useManagedImageUrl } from "@/components/site/managed-image";

/** One slow row of client names: a full loop takes about 55 seconds; hover pauses it. */
export function ClientTrustMarquee() {
  const names = (copy: string) =>
    trustedClients.map(({ slug, name }) => <li key={copy + slug}>{name}</li>);
  return (
    <section className="client-marquee" aria-labelledby="client-marquee-title">
      <h2 id="client-marquee-title">Trusted by our clients</h2>
      <div className="client-marquee-viewport" role="group" aria-label="Client names" tabIndex={0}>
        <div
          className="client-marquee-track"
          style={{ "--client-count": trustedClients.length } as CSSProperties}
        >
          <ul>{names("a")}</ul>
          <ul aria-hidden="true">{names("b")}</ul>
        </div>
      </div>
    </section>
  );
}

/** A project card: the blueprint draws, the photo comes through, a click zooms it open. */
export function ProjectTile({
  project,
  index,
  columns,
}: {
  project: ClientProject;
  index: number;
  columns: number;
}) {
  const reduced = usePrefersReducedMotion();
  const image = useRef<HTMLSpanElement>(null);
  const photo = useManagedImageUrl(projectPhoto(project));
  const hidden = useZoomLanding("project-" + project.slug, image, { src: photo });
  return (
    <motion.div
      className="clients-gallery-tile glass-edge"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={fadeOnly({ duration: 1.1, ease: EASE, delay: (index % columns) * 0.12 }, reduced)}
    >
      <Link
        to="/projects/$slug"
        params={{ slug: project.slug }}
        data-cursor
        onClick={() => launchZoom("project-" + project.slug, image.current, photo)}
      >
        <span
          ref={image}
          className="clients-gallery-image"
          style={hidden ? { visibility: "hidden" } : undefined}
        >
          <BlueprintReveal
            src={photo}
            blueprint={projectBlueprint(project)}
            alt={projectAlt(project)}
            width={project.width}
            height={project.height}
            loading="lazy"
            decoding="async"
          />
        </span>
        <span className="clients-gallery-caption">
          <strong>{project.name}</strong>
          {project.description && <em>{project.description}</em>}
        </span>
      </Link>
    </motion.div>
  );
}

export function ProjectGrid({ projects, limited }: { projects: readonly ClientProject[]; limited?: boolean }) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const medium = useMediaQuery("(min-width: 520px)");
  const columns = wide ? (limited ? 4 : 3) : medium ? 2 : 1;
  return (
    <CursorArea className="clients-gallery-grid">
      {projects.map((project, i) => (
        <ProjectTile key={project.slug} project={project} index={i} columns={columns} />
      ))}
    </CursorArea>
  );
}

/** The landing page's featured projects, with a link to the full gallery. */
export function ClientsShowcase({
  limit = 4,
  featured = [],
}: {
  limit?: number;
  /** Slugs chosen in the admin panel; empty shows the first projects. */
  featured?: string[];
}) {
  const chosen = featured.flatMap((slug) => listedProjects.find((p) => p.slug === slug) ?? []);
  return (
    <section className="clients-gallery" aria-labelledby="clients-title">
      <header className="clients-gallery-heading">
        <div>
          <p className="clients-gallery-kicker">Our Projects</p>
          <div className="heading-with-dimension">
            <h2 id="clients-title">
              <SplitText text="Project Gallery" />
            </h2>
            <DimensionLine label="since 2007" />
          </div>
        </div>
        <Link className="clients-gallery-link" to="/projects">
          <span>View all</span> <ArrowRight size={22} aria-hidden="true" />
        </Link>
      </header>
      <ProjectGrid projects={(chosen.length ? chosen : listedProjects).slice(0, limit)} limited />
    </section>
  );
}
