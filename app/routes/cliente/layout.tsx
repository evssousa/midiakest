import { Link, Outlet } from "react-router";
import type { Route } from "./+types/layout";
import { CabecalhoPainel } from "~/components/Painel";
import { exigirCliente } from "~/lib/cliente.server";
import { chamadosDoCliente } from "~/lib/conversa.server";

export const meta = () => [{ title: "Área do cliente | Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export async function loader({ request }: Route.LoaderArgs) {
  const c = await exigirCliente(request);
  return { ajuda: (await chamadosDoCliente(c.id)).filter((h) => h.novas).length };
}

export default function ClienteLayout({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <CabecalhoPainel
        inicio="/cliente"
        rotulo="Área do cliente, início"
        sair="/cliente/sair"
        menu={[
          { to: "/cliente", l: "Pedidos" },
          { to: "/cliente/ajuda", l: "Ajuda", n: loaderData.ajuda },
          { to: "/cliente/conta", l: "Conta" },
        ]}
      >
        <Link to="/" className="ligacao py-2">
          Ver o site
        </Link>
      </CabecalhoPainel>
      <Outlet />
    </>
  );
}
