import { Link } from "@tanstack/react-router";
import { CinematicHero, commercialWalk, entranceRepair, entranceReview, fixture, showroomTour } from "./cinematic-hero";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, ArrowDown, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClientsShowcase, ClientTrustMarquee } from "@/components/ui/clients-showcase";
import { images } from "@/lib/platform/data";
import { PublicLayout } from "./layout";
import { ProductsAndServices } from "./products";
import { CompanySections } from "./company-sections";
import { ParallaxReveal } from "@/components/ui/parallax-reveal";
import { ManagedImage } from "./managed-image";
export function HomePage() {
  const [preview, setPreview] = useState<typeof fixture | null>(null);
  useEffect(() => {
    if (import.meta.env.DEV) {
      const mode = new URLSearchParams(location.search).get("commercial");
      if (mode === "repair" || mode === "journey" || mode === "inspection") {
        const files = Object.keys(import.meta.glob([
          "/walk.local/repair/*.webp", "/walk.local/shot-[3-8]/*.webp",
        ]));
        setPreview(entranceRepair(files, mode));
        return;
      }
      if (mode === null || mode === "showroom" || mode === "poster" || mode === "forecourt") {
        const files = Object.keys(import.meta.glob([
          "/walk.local/forecourt-v1/*.webp", "/walk.local/shot-2b/*.webp",
          "/walk.local/shot-[3-8]/*.webp",
        ]));
        const showroom = showroomTour(files, mode === "forecourt" ? 1 : undefined);
        if (mode === "poster") setPreview({ ...showroom, posterOnly: true });
        else if (mode === "showroom" || !showroom.posterOnly) setPreview(showroom);
        return;
      }
      setPreview(mode === "entrance" || mode === "review" ? commercialWalk : mode === "original" ? entranceReview : mode === "test" ? fixture : null);
    }
  }, []);
  const [slide, setSlide] = useState(0);
  return (
    <PublicLayout>
      {import.meta.env.DEV && preview ? (
        preview === entranceReview || preview === commercialWalk ? (
          <div id="entrance-test">
            <CinematicHero tour={preview} />
          </div>
        ) : (
          <CinematicHero tour={preview} />
        )
      ) : (
        <section className="hero">
          <img
            src={[images.living, images.kitchen, images.bedroom][slide]}
            alt="Illustrative contemporary interior with natural wood and soft ivory furnishings"
          />
          <div className="hero-content">
            <div className="eyebrow">Thoughtfully designed. Beautifully lived.</div>
            <h1>
              Transforming Spaces
              <br />
              Into <em>Experiences.</em>
            </h1>
            <p className="hero-copy">
              From the first idea to the finishing touch, we bring your vision to life with
              thoughtful design and a personal approach.
            </p>
            <div className="hero-actions">
              <Button asChild variant="hero">
                <Link to="/projects">
                  Explore Our Work <ArrowUpRight />
                </Link>
              </Button>
              <Button asChild variant="heroOutline">
                <Link to="/book-consultation">
                  Book a Consultation <ArrowUpRight />
                </Link>
              </Button>
            </div>
          </div>
          <div className="hero-bottom">
            <span className="flex items-center gap-2">
              <MapPin size={12} /> VIJAYAWADA, ANDHRA PRADESH
            </span>
            <a href="#products" className="flex items-center gap-3">
              DISCOVER PRODUCTS <ArrowDown size={13} />
            </a>
            <div className="hero-number">
              0{slide + 1}
              <span />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next interior image"
                onClick={() => setSlide((slide + 1) % 3)}
              >
                <ArrowRight />
              </Button>
            </div>
          </div>
        </section>
      )}
      <ProductsAndServices
        embedded
        afterServices={
          <div className="client-exhibition">
            <ClientsShowcase />
            <ClientTrustMarquee />
          </div>
        }
      />
      <ParallaxReveal />
      <CompanySections />
    </PublicLayout>
  );
}
