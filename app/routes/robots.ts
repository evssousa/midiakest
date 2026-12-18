import { absoluteUrl } from "~/lib/site";

export const loader = () =>
  new Response(`User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${absoluteUrl("/sitemap.xml")}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
