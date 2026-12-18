import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("servicos", "routes/servicos.tsx"),
  route("servicos/:slug", "routes/servico.tsx"),
  route("portfolio", "routes/portfolio.tsx"),
  route("planos", "routes/planos.tsx"),
  route("simular", "routes/simular.tsx"),
  route("briefing", "routes/briefing.tsx"),
  route("contato", "routes/contato.tsx"),
  route("termos", "routes/termos.tsx"),
  route("privacidade", "routes/privacidade.tsx"),
  route("admin/login", "routes/admin/login.tsx"),
  route("admin/sair", "routes/admin/sair.ts"),
  layout("routes/admin/layout.tsx", [route("admin", "routes/admin/lista.tsx"), route("admin/briefing/:id", "routes/admin/detalhe.tsx"), route("admin/precos", "routes/admin/precos.tsx")]),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("robots.txt", "routes/robots.ts"),
  route("*", "routes/nao-encontrada.tsx"),
] satisfies RouteConfig;
