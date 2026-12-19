import { Link, Outlet } from "react-router";
import type { Route } from "./+types/layout";
import { CabecalhoPainel } from "~/components/Painel";
import { MENU } from "~/lib/acessos";
import { exigir } from "~/lib/auth.server";
import { garantirMensalidades, paraConferir } from "~/lib/contratacao.server";
import { pendencias } from "~/lib/conversa.server";

export const meta = () => [{ title: "Painel | Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export async function loader({ request }: Route.LoaderArgs) {
  const eu = await exigir(request);
  await garantirMensalidades();
  const [p, conferir] = await Promise.all([pendencias(), paraConferir()]);
  const pode = (a: (typeof eu.acessos)[number]) => eu.acessos.includes(a);
  // Cada pessoa recebe só o menu e os contadores do que pode abrir.
  const novos: Record<string, number> = { "/admin": pode("recados") ? p.recados : 0, "/admin/chamados": p.chamados, "/admin/financeiro": conferir };
  const menu = MENU.filter((m) => pode(m.acesso)).map(({ to, l }) => ({ to, l, n: novos[to] }));
  if (eu.admin) menu.push({ to: "/admin/equipe", l: "Equipe", n: 0 });
  menu.push({ to: "/admin/conta", l: "Conta", n: 0 });
  return { menu };
}

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <CabecalhoPainel
        inicio="/admin"
        rotulo="Painel, página inicial"
        sair="/admin/sair"
        menu={loaderData.menu}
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
