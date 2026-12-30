/**
 * Completed client projects shown in the gallery, on /projects and on the map.
 * Edit this file to add projects, change captions or set map positions.
 */
export interface ClientProject {
  slug: string;
  /** Photo size in pixels, so the layout does not jump while it loads. */
  width: number;
  height: number;
  name: string;
  description?: string;
  /** Town or city, as far as it is known. */
  city?: string;
  /**
   * Map pin [latitude, longitude]. Leave null to keep the project off the map.
   * TODO: replace the city-centre positions marked "approximate" with the exact sites.
   */
  location: [number, number] | null;
  approximate?: boolean;
  /** Shown in the gallery and on /projects (false hides a duplicate or alternate photo). */
  listed: boolean;
  /** Named in the "Trusted by our clients" row. */
  trusted: boolean;
}

// City centres, used until exact site coordinates are supplied.
const vijayawada: [number, number] = [16.5062, 80.648];
const hyderabad: [number, number] = [17.385, 78.4867];
const khammam: [number, number] = [17.2473, 80.1514];

export const clientProjects: readonly ClientProject[] = [
  { slug: "apcpdcl", width: 764, height: 464, name: "APCPDCL", description: "Vijayawada · Elevation work", city: "Vijayawada", location: vijayawada, approximate: true, listed: true, trusted: true },
  { slug: "apcpdcl-entrance", width: 768, height: 510, name: "APCPDCL", description: "Vijayawada · Entrance elevation", city: "Vijayawada", location: null, listed: false, trusted: false },
  { slug: "apcpdcl-before", width: 768, height: 507, name: "APCPDCL", description: "Vijayawada · Before elevation work", city: "Vijayawada", location: null, listed: false, trusted: false },
  { slug: "vinayaka-corporations", width: 362, height: 410, name: "Vinayaka Corporations", description: "Suzuki Showroom · Vijayawada", city: "Vijayawada", location: null, listed: false, trusted: true },
  { slug: "chandana-grand", width: 485, height: 367, name: "Chandana Grand", description: "Vijayawada", city: "Vijayawada", location: vijayawada, approximate: true, listed: true, trusted: true },
  { slug: "tool-five", width: 443, height: 322, name: "Tool Five", description: "Storefront project", location: null, listed: true, trusted: false },
  { slug: "dgu-glass-elevation", width: 574, height: 372, name: "DGU Glass Elevation", description: "IT & Commercial Building · Hyderabad", city: "Hyderabad", location: hyderabad, approximate: true, listed: true, trusted: false },
  { slug: "suzuki-showrooms", width: 534, height: 374, name: "Suzuki Showrooms", description: "Showroom project", location: null, listed: true, trusted: false },
  { slug: "software-office", width: 529, height: 302, name: "Software Office", description: "Vijayawada", city: "Vijayawada", location: vijayawada, approximate: true, listed: true, trusted: false },
  { slug: "inventiz", width: 510, height: 286, name: "Inventiz", description: "Software Office", location: null, listed: true, trusted: true },
  { slug: "sravani-hospital", width: 458, height: 326, name: "Sravani Hospital", description: "Khammam", city: "Khammam", location: khammam, approximate: true, listed: true, trusted: true },
  { slug: "anvita-honda", width: 518, height: 292, name: "Anvita Honda", description: "Vijayawada", city: "Vijayawada", location: vijayawada, approximate: true, listed: true, trusted: true },
  { slug: "crux-bio-tech", width: 475, height: 291, name: "Crux Bio-Tech", location: null, listed: true, trusted: true },
  { slug: "capital-cooperative-banks", width: 496, height: 281, name: "Capital Cooperative Banks", location: null, listed: true, trusted: true },
  { slug: "nakshatra-convention-hall", width: 489, height: 295, name: "Nakshatra Convention Hall", location: null, listed: true, trusted: true },
];

export const listedProjects = clientProjects.filter((project) => project.listed);
export const trustedClients = clientProjects.filter((project) => project.trusted);
export const projectPhoto = (project: ClientProject) => `/images/clients/${project.slug}.jpg`;
export const projectBlueprint = (project: ClientProject) => `/images/blueprints/${project.slug}.json`;
export const projectAlt = (project: ClientProject) =>
  `${project.name}${project.description ? ` – ${project.description}` : ""}, completed by Lakshmi Durga Infrastructure`;
export const findProject = (slug: string) => listedProjects.find((project) => project.slug === slug);
