import { Link, Outlet, useLocation } from "react-router";
import type { Route } from "./+types/layout";
import { aberto, BarraCliente } from "~/components/AreaCliente";
import { CabecalhoPainel } from "~/components/Painel";
import { exigirCliente } from "~/lib/cliente.server";
import { cobrancasDoCliente, garantirMensalidades } from "~/lib/contratacao.server";
import { chamadosDoCliente } from "~/lib/conversa.server";

export const links: Route.LinksFunction = () => [{ rel: "manifest", href: "/manifest-cliente.webmanifest" }];
export const meta = () => [{ title: "Área do cliente | Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export async function loader({ request }: Route.LoaderArgs) {
  const c = await exigirCliente(request);
  await garantirMensalidades();
  const [chamados, cobrancas] = await Promise.all([chamadosDoCliente(c.id), cobrancasDoCliente(c.id)]);
  return { ajuda: chamados.filter((h) => h.novas).length, pagar: cobrancas.filter((x) => x.status === "aberta" && !x.informadoEm).length };
}

export default function ClienteLayout({ loaderData }: Route.ComponentProps) {
  const { pathname } = useLocation();
  const menu = [
    { to: "/cliente", l: "Início" },
    { to: "/cliente/financeiro", l: "Pagamentos", n: loaderData.pagar },
    { to: "/cliente/ajuda", l: "Ajuda", n: loaderData.ajuda },
    { to: "/cliente/conta", l: "Conta" },
  ];
  return (
    <div className="max-md:pb-20">
      <CabecalhoPainel
        inicio="/cliente"
        rotulo="Área do cliente, início"
        sair="/cliente/sair"
        menu={menu}
        ativo={(to) => aberto(to, pathname)}
        barra
      >
        <Link to="/" className="ligacao py-2">
          Ver o site
        </Link>
      </CabecalhoPainel>
      <Outlet />
      <BarraCliente menu={menu} />
    </div>
  );
}
