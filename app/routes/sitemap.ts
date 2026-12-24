import { absoluteUrl, SERVICOS } from "~/lib/site";
import { foraDoSite } from "~/lib/store.server";

export async function loader() {
  const fora = (await foraDoSite()).tipos;
  const urls = ["/", "/servicos", ...SERVICOS.filter((s) => !fora.includes(s.tipo)).map((s) => `/servicos/${s.slug}`), "/modelos", "/portfolio", "/planos", "/briefing", "/contato", "/ajuda", "/termos", "/privacidade"];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${absoluteUrl(u)}</loc></url>`).join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
