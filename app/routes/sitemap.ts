import { absoluteUrl, SERVICOS } from "~/lib/site";

export function loader() {
  const urls = ["/", "/servicos", ...SERVICOS.map((s) => `/servicos/${s.slug}`), "/portfolio", "/planos", "/briefing", "/contato", "/termos", "/privacidade"];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${absoluteUrl(u)}</loc></url>`).join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
