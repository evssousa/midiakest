import { absoluteUrl } from "~/lib/site";

export const loader = () =>
  new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /cliente\nDisallow: /conversa\nDisallow: /assistente\n\nSitemap: ${absoluteUrl("/sitemap.xml")}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
