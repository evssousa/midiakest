import { useEffect } from "react";
import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import type { Route } from "./+types/root";
import fonte from "@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2?url";
import "./app.css";
import { AjudaFlutuante } from "./components/Assistente";
import { Cabecalho, Rodape } from "./components/Casca";
import { ligarIma, ligarRolagemSuave } from "./lib/movimento";
import { guardarOrigem } from "./lib/origem";
import { foraDoSite, precosPublicos } from "./lib/store.server";

/** O menu só oferece a simulação quando ela está ligada no painel, e só os serviços que não foram desativados. */
export const loader = async () => ({ simulador: Boolean(await precosPublicos()), tiposFora: (await foraDoSite()).tipos });

export const links: Route.LinksFunction = () => [
  { rel: "preload", as: "font", type: "font/woff2", href: fonte, crossOrigin: "anonymous" },
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "icon", href: "/favicon-48.png", sizes: "48x48", type: "image/png" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
];

/** Painel da agência e área do cliente têm cabeçalho próprio. */
const ehPainel = (p: string) => /^\/(admin|cliente)(\/|$)/.test(p);

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const painel = ehPainel(pathname);
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0a0d0b" />
        <Meta />
        <Links />
        {/* Sem JavaScript as cenas aparecem paradas e completas. */}
        <script dangerouslySetInnerHTML={{ __html: 'document.documentElement.classList.add("js")' }} />
      </head>
      <body>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-verde focus:px-4 focus:py-3 focus:font-bold">
          Pular para o conteúdo
        </a>
        {!painel && <Cabecalho />}
        <main id="conteudo" tabIndex={-1} className="outline-none">
          {children}
        </main>
        {!painel && <Rodape />}
        {!painel && !/^\/(briefing|simular|ajuda|conversa)(\/|$)/.test(pathname) && <AjudaFlutuante />}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const nativa = ehPainel(pathname) || pathname === "/briefing" || pathname === "/simular";
  useEffect(guardarOrigem, []);
  useEffect(ligarIma, []);
  useEffect(() => (nativa ? undefined : ligarRolagemSuave()), [nativa]);
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const nao = isRouteErrorResponse(error) && error.status === 404;
  if (isRouteErrorResponse(error) && error.status === 403)
    return (
      <section className="caixa faixa grid justify-items-start gap-6">
        <title>Sem acesso | Mídia Kest</title>
        <h1 className="t1">Você não tem acesso a esta parte</h1>
        <p className="lide text-cinza">Se precisar dela no seu trabalho, peça a um administrador da agência.</p>
        <Link to="/admin" className="btn">
          Voltar ao painel
        </Link>
      </section>
    );
  return (
    <section className="caixa faixa grid justify-items-start gap-6">
      <title>{nao ? "Página não encontrada | Mídia Kest" : "Erro | Mídia Kest"}</title>
      <h1 className="t1">{nao ? "Esta página não existe" : "A página não carregou"}</h1>
      <p className="lide text-cinza">{nao ? "O endereço pode ter mudado. Comece pela página inicial ou vá direto ao briefing." : "Atualize a página. Se continuar, avise a gente pela página de ajuda."}</p>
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
