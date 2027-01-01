import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useInView } from "motion/react";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import { EASE, SplitText } from "@/components/motion";
import { ManagedImage } from "./managed-image";
import { mapView } from "@/lib/platform/map";
import { listedProjects, projectAlt, projectPhoto, type ClientProject } from "@/lib/platform/projects";

type Place = { key: string; position: [number, number]; projects: ClientProject[] };

/**
 * OpenStreetMap, darkened to match the site. Pins drop in one after another when
 * the map scrolls into view; a pin opens a glass card for the project(s) there.
 */
export default function ProjectsMap() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const near = useInView(section, { once: true, margin: "300px 0px" });
  const seen = useInView(section, { once: true, margin: "0px 0px -25% 0px" });
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<{ place: Place; index: number } | null>(null);
  // Projects at the same spot share one pin.
  const places = useMemo(() => {
    const byKey = new Map<string, Place>();
    for (const project of listedProjects) {
      if (!project.location) continue;
      const key = project.location.join(",");
      const place = byKey.get(key) ?? { key, position: project.location, projects: [] };
      place.projects.push(project);
      byKey.set(key, place);
    }
    return [...byKey.values()];
  }, []);

  useEffect(() => {
    if (!near || !canvas.current || map.current) return;
    let cancelled = false;
    void Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]).then(([L]) => {
      if (cancelled || !canvas.current) return;
      const instance = L.map(canvas.current, {
        center: mapView.centre,
        zoom: mapView.zoom,
        scrollWheelZoom: false,
        zoomControl: true,
        attributionControl: true,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(instance);
      map.current = instance;
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [near]);

  // Drop the pins once the map is on screen.
  useEffect(() => {
    if (!ready || !seen || !map.current) return;
    let cancelled = false;
    const markers: { remove(): void }[] = [];
    void import("leaflet").then((L) => {
      if (cancelled || !map.current) return;
      places.forEach((place, i) => {
        const count = place.projects.length;
        const icon = L.divIcon({
          className: "map-pin",
          html: `<span class="map-pin-drop" style="animation-delay:${i * 140}ms"><span class="map-pin-head"><span>${count > 1 ? count : ""}</span></span></span>`,
          iconSize: [34, 44],
          iconAnchor: [17, 42],
        });
        const marker = L.marker(place.position, {
          icon,
          keyboard: true,
          title: place.projects.map((p) => p.name).join(", "),
          alt: `${count} project${count > 1 ? "s" : ""}: ${place.projects.map((p) => p.name).join(", ")}`,
        })
          .on("click", () => setOpen({ place, index: 0 }))
          .addTo(map.current!);
        markers.push(marker);
      });
    });
    return () => {
      cancelled = true;
      markers.forEach((marker) => marker.remove());
    };
  }, [ready, seen, places]);

  useEffect(() => () => void map.current?.remove(), []);

  const shown = open ? open.place.projects[open.index] : undefined;
  return (
    <section ref={section} className="projects-map-section" aria-labelledby="projects-map-title">
      <header>
        <p className="eyebrow">Where we have worked</p>
        <h2 id="projects-map-title">
          <SplitText text="Projects on the map." />
        </h2>
        <p className="projects-map-note">
          Pins mark the town or city of each project.
        </p>
      </header>
      <div className="projects-map-frame">
        <div ref={canvas} className="projects-map" role="region" aria-label="Map of project locations" />
        <AnimatePresence>
          {open && shown && (
            <motion.div
              key={open.place.key}
              className="projects-map-card"
              role="dialog"
              aria-label={shown.name}
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <button
                type="button"
                className="projects-map-close"
                aria-label="Close project card"
                onClick={() => setOpen(null)}
              >
                <X size={16} aria-hidden="true" />
              </button>
              <ManagedImage source={projectPhoto(shown)} alt={projectAlt(shown)} width={shown.width} height={shown.height} />
              <div className="projects-map-card-body">
                <strong>{shown.name}</strong>
                {shown.description && <small>{shown.description}</small>}
                <Link to="/projects/$slug" params={{ slug: shown.slug }}>
                  View project <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
              {open.place.projects.length > 1 && (
                <div className="projects-map-pager">
                  <button
                    type="button"
                    aria-label="Previous project here"
                    onClick={() =>
                      setOpen({
                        place: open.place,
                        index: (open.index - 1 + open.place.projects.length) % open.place.projects.length,
                      })
                    }
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                  </button>
                  <span aria-live="polite">
                    {open.index + 1} of {open.place.projects.length} here
                  </span>
                  <button
                    type="button"
                    aria-label="Next project here"
                    onClick={() =>
                      setOpen({ place: open.place, index: (open.index + 1) % open.place.projects.length })
                    }
                  >
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
