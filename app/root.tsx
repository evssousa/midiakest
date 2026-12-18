import { useEffect } from "react";
import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import type { Route } from "./+types/root";
import fonte from "@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2?url";
import "./app.css";
import { Cabecalho, Rodape, WhatsFlutuante } from "./components/Casca";
import { guardarOrigem } from "./lib/origem";

export const links: Route.LinksFunction = () => [
  { rel: "preload", as: "font", type: "font/woff2", href: fonte, crossOrigin: "anonymous" },
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "icon", href: "/favicon-48.png", sizes: "48x48", type: "image/png" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const admin = pathname.startsWith("/admin");
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0a0d0b" />
        <Meta />
        <Links />
      </head>
      <body>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-verde focus:px-4 focus:py-3 focus:font-bold">
          Pular para o conteúdo
        </a>
        {!admin && <Cabecalho />}
        <main id="conteudo" tabIndex={-1} className="outline-none">
          {children}
        </main>
        {!admin && <Rodape />}
        {!admin && pathname !== "/briefing" && <WhatsFlutuante />}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  useEffect(guardarOrigem, []);
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const nao = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section className="caixa faixa grid justify-items-start gap-6">
      <title>{nao ? "Página não encontrada | Mídia Kest" : "Erro | Mídia Kest"}</title>
      <h1 className="t1">{nao ? "Esta página não existe" : "A página não carregou"}</h1>
      <p className="lide text-cinza">{nao ? "O endereço pode ter mudado. Comece pela página inicial ou vá direto ao briefing." : "Atualize a página. Se continuar, fale com a gente pelo WhatsApp."}</p>
      {import.meta.env.DEV && error instanceof Error && <pre className="max-w-full overflow-auto text-sm">{error.stack}</pre>}
      <div className="flex flex-wrap gap-5">
        <Link to="/" className="btn">
          Ir para o início
        </Link>
        <Link to="/briefing" className="btn btn-linha">
          Fazer briefing
        </Link>
      </div>
    </section>
  );
}
