import type { ClientProject } from "./projects";

/** A one-line description for a project page, built only from its known details. */
export const metaDescription = (project: ClientProject) =>
  `${project.name}${project.description ? ` (${project.description})` : ""}: a project completed by Lakshmi Durga Infrastructure. See the photo and ask for a quote for similar work.`;
