import { absoluteUrl, site } from "./site";

type HeadOptions = {
  /** Page preview image (a site path or full URL). Defaults to the site preview image. */
  image?: string | undefined;
  /** The page's own path, for the canonical link and og:url. */
  path?: string | undefined;
};

/** Title, description and link-preview tags for one page. */
export function pageHead(title: string, description: string, options: HeadOptions | string = {}) {
  const { image, path } = typeof options === "string" ? { image: options, path: undefined } : options;
  const fullTitle = `${title} | ${site.name}`;
  const preview = absoluteUrl(image ?? site.shareImage);
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      { property: "og:site_name", content: site.name },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:image", content: preview },
      ...(path ? [{ property: "og:url", content: absoluteUrl(path) }] : []),
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: fullTitle },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: preview },
    ],
    links: path ? [{ rel: "canonical", href: absoluteUrl(path) }] : [],
  };
}
