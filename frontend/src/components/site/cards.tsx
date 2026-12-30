import { Link } from "@tanstack/react-router";
import { ManagedMaskImage } from "./managed-image";
import { ArrowUpRight } from "lucide-react";
import { services } from "@/lib/platform/data";
import { Reveal } from "@/components/motion";
export function ServiceCard({ service }: { service: (typeof services)[number] }) {
  return (
    <Reveal as="article" className="image-card" y={40} blur>
      <Link to="/services/$slug" params={{ slug: service.slug }}>
        <div className="image-wrap">
          <ManagedMaskImage source={service.image} alt={service.name} loading="lazy" decoding="async" />
        </div>
        <div className="card-meta mt-4">
          <span>{service.category.toUpperCase()}</span>
          <ArrowUpRight size={16} />
        </div>
        <h3>{service.name}</h3>
        <p>{service.description}</p>
      </Link>
    </Reveal>
  );
}
