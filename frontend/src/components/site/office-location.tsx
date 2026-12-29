import { ArrowUpRight, MapPin, Phone } from "lucide-react";
import { Reveal, RevealGroup, RevealItem, SplitText } from "@/components/motion";
import { useCompanySections } from "@/lib/platform/company-sections";
import { locationPage } from "@/lib/platform/data";

// Office location with the Google map, closing the home page just above the footer.
export function OfficeLocation() {
  const { contact } = useCompanySections();
  const directions = locationPage.directionsUrl ?? contact.directions;
  return (
    <div className="company-story office-location">
      <section className="company-wrap office-location-grid" aria-labelledby="office-location-heading">
        <div>
          <p className="company-kicker">{locationPage.kicker}</p>
          <h2 id="office-location-heading">
            <SplitText text="Find our office." />
          </h2>
          <Reveal as="p" y={14} delay={0.2}>
            Drop by to see materials and talk through your project. Please call ahead to confirm a
            visit time.
          </Reveal>
          <RevealGroup className="office-location-details" stagger={0.1} delay={0.2}>
            <RevealItem className="office-location-entry">
              <span aria-hidden="true">
                <MapPin size={20} />
              </span>
              <address>{contact.address}</address>
            </RevealItem>
            <RevealItem className="office-location-entry">
              <span aria-hidden="true">
                <Phone size={20} />
              </span>
              <a href={"tel:+91" + contact.primaryPhone}>+91 {contact.primaryPhone}</a>
            </RevealItem>
          </RevealGroup>
          {directions && (
            <a
              className="office-location-button"
              href={directions}
              target="_blank"
              rel="noopener noreferrer"
            >
              Get directions <ArrowUpRight size={16} />
            </a>
          )}
        </div>
        <Reveal className="office-location-map" y={24} delay={0.1}>
          {locationPage.mapEmbedUrl ? (
            <iframe
              src={locationPage.mapEmbedUrl}
              title={`Map of our office, ${locationPage.areaLabel}`}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <a className="office-location-fallback" href={directions} target="_blank" rel="noopener noreferrer">
              <MapPin size={34} aria-hidden="true" />
              Open the map in Google Maps
            </a>
          )}
        </Reveal>
      </section>
    </div>
  );
}
