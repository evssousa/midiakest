import { Link, Outlet } from "react-router";
import type { Route } from "./+types/layout";
import { CabecalhoPainel } from "~/components/Painel";
import { requireAdmin } from "~/lib/auth.server";
import { pendencias } from "~/lib/conversa.server";

export const meta = () => [{ title: "Painel | Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  return pendencias();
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
          { to: "/admin/clientes", l: "Clientes" },
          { to: "/admin/precos", l: "Preços" },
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
