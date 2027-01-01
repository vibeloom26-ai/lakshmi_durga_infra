import { companySectionsDefaults } from "./company-sections";
import { cloudImage } from "./media";
import { serviceShowcase } from "./service-showcase";

/**
 * Facts used for search engines and link previews. Fill in the TODO items; until
 * then they are simply left out of the structured data rather than guessed.
 */
export const site = {
  /** TODO: change if the site moves to its own domain. */
  url: "https://lakshmi-durga-infra.pages.dev",
  name: "Lakshmi Durga Infrastructure",
  /** Preview image for pages that have none of their own (a completed project). */
  shareImage: "/images/clients/dgu-glass-elevation.jpg",
  address: {
    streetAddress: "G8, Vambay Colony, Ajith Singh Nagar",
    addressLocality: "Vijayawada",
    addressRegion: "Andhra Pradesh",
    postalCode: "520015",
    addressCountry: "IN",
  },
  phones: [companySectionsDefaults.contact.primaryPhone, companySectionsDefaults.contact.secondaryPhone],
  email: companySectionsDefaults.contact.email,
  foundingDate: "2007",
  /** TODO: exact office position, e.g. { latitude: 16.5xxx, longitude: 80.6xxx }. */
  geo: null as { latitude: number; longitude: number } | null,
  /**
   * TODO: opening hours in schema.org form, e.g. ["Mo-Sa 09:30-19:00"].
   * Left empty because the hours have not been confirmed.
   */
  openingHours: [] as string[],
  sameAs: [
    "https://www.instagram.com/interiorslakshmidurga",
    "https://www.facebook.com/share/1CaERTLUwU/",
    "https://www.youtube.com/@lakshmidurgainteriors6795",
  ],
};

export const absoluteUrl = (path: string) => {
  const url = cloudImage(path);
  return url.startsWith("https://") ? url : site.url + (url.startsWith("/") ? url : "/" + url);
};

/** schema.org GeneralContractor (a LocalBusiness) for the whole company. */
export function businessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "GeneralContractor",
    "@id": site.url + "/#business",
    name: site.name,
    url: site.url,
    logo: absoluteUrl("/icons/icon-512.png"),
    image: absoluteUrl(site.shareImage),
    email: site.email,
    telephone: site.phones.map((phone) => "+91" + phone),
    foundingDate: site.foundingDate,
    address: { "@type": "PostalAddress", ...site.address },
    ...(site.geo ? { geo: { "@type": "GeoCoordinates", ...site.geo } } : {}),
    ...(site.openingHours.length ? { openingHours: site.openingHours } : {}),
    areaServed: ["Vijayawada", "Andhra Pradesh", "Telangana"],
    sameAs: site.sameAs,
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Services",
      itemListElement: serviceShowcase
        .filter((service) => service.published)
        .map((service) => ({
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: service.name,
            description: service.description,
            url: `${site.url}/services/${service.slug}`,
          },
        })),
    },
  };
}
