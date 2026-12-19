import { Link, Outlet } from "react-router";
import type { Route } from "./+types/layout";
import { CabecalhoPainel } from "~/components/Painel";
import { requireAdmin } from "~/lib/auth.server";
import { garantirMensalidades, paraConferir } from "~/lib/contratacao.server";
import { pendencias } from "~/lib/conversa.server";

export const meta = () => [{ title: "Painel | Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  await garantirMensalidades();
  return { ...(await pendencias()), conferir: await paraConferir() };
}

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <CabecalhoPainel
        inicio="/admin"
        rotulo="Painel, lista de pedidos"
        sair="/admin/sair"
        menu={[
          { to: "/admin", l: "Pedidos", n: loaderData.recados },
          { to: "/admin/chamados", l: "Chamados", n: loaderData.chamados },
          { to: "/admin/financeiro", l: "Financeiro", n: loaderData.conferir },
          { to: "/admin/sites", l: "Sites" },
          { to: "/admin/clientes", l: "Clientes" },
          { to: "/admin/assistente", l: "Assistente" },
          { to: "/admin/precos", l: "Preços" },
          { to: "/admin/ajustes", l: "Ajustes" },
        ]}
      >
        <Link to="/" className="ligacao py-2">
          Ver o site
        </Link>
      </CabecalhoPainel>
      <div className="caixa py-10">
        <Outlet />
      </div>
    </>
  );
}
