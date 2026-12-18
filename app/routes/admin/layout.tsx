import { Form, Link, NavLink, Outlet } from "react-router";
import type { Route } from "./+types/layout";
import { Logo } from "~/components/ui";
import { requireAdmin } from "~/lib/auth.server";

export const meta = () => [{ title: "Painel | Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  return null;
}

export default function AdminLayout() {
  return (
    <>
      <header className="escuro">
        <div className="caixa flex flex-wrap items-center justify-between gap-4 py-4">
          <Link to="/admin" aria-label="Painel, lista de briefings">
            <Logo />
          </Link>
          <nav aria-label="Painel" className="flex flex-wrap items-center gap-x-6">
            {[{ to: "/admin", l: "Briefings" }, { to: "/admin/precos", l: "Preços" }].map((m) => (
              <NavLink key={m.to} to={m.to} end className={({ isActive }) => `py-2 font-semibold decoration-verde decoration-[3px] underline-offset-8 hover:underline ${isActive ? "underline" : ""}`}>
                {m.l}
              </NavLink>
            ))}
            <Link to="/" className="ligacao py-2">
              Ver o site
            </Link>
            <Form method="post" action="/admin/sair">
              <button className="ligacao py-2">Sair</button>
            </Form>
          </nav>
        </div>
      </header>
      <div className="caixa py-10">
        <Outlet />
      </div>
    </>
  );
}
