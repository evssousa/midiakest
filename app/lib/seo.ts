import type { MetaDescriptor } from "react-router";
import { absoluteUrl, SITE } from "./site";

/** title, description, canonical, Open Graph e Twitter Card de uma página. */
export function seo({ title, description = SITE.description, path, noindex }: { title?: string; description?: string; path: string; noindex?: boolean }): MetaDescriptor[] {
  const full = title ? `${title} | ${SITE.name}` : `${SITE.name} | ${SITE.tagline}`;
  return [
    { title: full },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: absoluteUrl(path) },
    { property: "og:site_name", content: SITE.name },
    { property: "og:locale", content: "pt_BR" },
    { property: "og:type", content: "website" },
    { property: "og:title", content: full },
    { property: "og:description", content: description },
    { property: "og:url", content: absoluteUrl(path) },
    { property: "og:image", content: absoluteUrl("/og.png") },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: `${SITE.name}, ${SITE.tagline}` },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "robots", content: noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large" },
  ];
}
