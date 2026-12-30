import { Form, Link, Outlet, useLocation } from "react-router";
import type { Route } from "./+types/layout";
import { ConviteAvisos } from "~/components/Avisos";
import { BarraAgencia, ColunaAgencia, type ItemAgencia } from "~/components/MenuAgencia";
import { Perguntas, useTextoPorSalvar } from "~/components/Pergunta";
import { Sair } from "~/components/Painel";
import { Logo } from "~/components/ui";
import { MENU } from "~/lib/acessos";
import { exigir, numeroDe } from "~/lib/auth.server";
import { garantirMensalidades, paraConferir } from "~/lib/contratacao.server";
import { pendencias } from "~/lib/conversa.server";
import { dataHora } from "~/lib/datas";
import { lerConfig } from "~/lib/db.server";

export const links: Route.LinksFunction = () => [{ rel: "manifest", href: "/manifest-equipe.webmanifest" }];
export const meta = () => [{ title: "Painel | Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export async function loader({ request }: Route.LoaderArgs) {
  const eu = await exigir(request);
  await garantirMensalidades();
  const [p, conferir] = await Promise.all([pendencias(numeroDe(eu)), paraConferir()]);
  const pode = (a: (typeof eu.acessos)[number]) => eu.acessos.includes(a);
  // Cada pessoa recebe só o menu e os contadores do que pode abrir.
  const novos: Record<string, number> = { "/admin/pedidos": pode("recados") ? p.recados : 0, "/admin/chamados": p.chamados, "/admin/financeiro": conferir };
  const menu: ItemAgencia[] = MENU.filter((m) => pode(m.acesso)).map(({ to, l, grupo }) => ({ to, l, grupo, n: novos[to] }));
  // Quem não cuida da Ajuda, mas recebeu um pedido de ajuda, precisa chegar até ele.
  if (!pode("chamados") && p.passados) menu.push({ to: "/admin/chamados", l: "Ajuda", grupo: "Dia a dia", n: p.meus });
  if (eu.admin) menu.push({ to: "/admin/equipe", l: "Equipe", grupo: "Configurações" });
  menu.push({ to: "/admin/conta", l: "Conta", grupo: "Configurações" });
  // Conta que ainda precisa ligar as duas etapas: só a tela da conta abre.
  return { menu: eu.falta2e ? [] : menu, pix: eu.id === null ? await lerConfig<{ quem: string; em: string; antes: string; depois: string }>("pix_alerta") : null };
}

// Telas que se abrem por dentro de um item do menu.
const DENTRO: Record<string, string[]> = { "/admin/pedidos": ["/admin/briefing", "/admin/origens"], "/admin/chamados": ["/admin/respostas"], "/admin/clientes": ["/admin/depoimentos"], "/admin/precos": ["/admin/extras"] };

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  const { pathname } = useLocation();
  const ativo = (to: string) => (to === "/admin" ? pathname.replace(/\/$/, "") === to : pathname.startsWith(to)) || (DENTRO[to] ?? []).some((d) => pathname.startsWith(d));
  const { menu } = loaderData;
  const guarda = useTextoPorSalvar();
  return (
    <div className="lg:grid lg:min-h-svh lg:grid-cols-[15.5rem_minmax(0,1fr)] print:!block">
      <ColunaAgencia menu={menu} ativo={ativo} />
      <div className="min-w-0 max-lg:pb-20" {...guarda}>
      <header className="escuro lg:hidden print:hidden">
        <div className="caixa flex items-center justify-between gap-6 py-4">
          <Link to="/admin" aria-label="Painel, página inicial">
            <Logo />
          </Link>
          {menu.length === 0 && <Sair sair="/admin/sair" />}
        </div>
      </header>
      {pathname === menu[0]?.to && <ConviteAvisos lado="agencia" />}
      {loaderData.pix && (
        <aside className="bg-erro text-white" role="alert">
          <div className="caixa flex flex-wrap items-center gap-x-8 gap-y-3 py-5">
            <p className="max-w-[52rem]">
              <strong>{loaderData.pix.quem} mudou a chave Pix que recebe os pagamentos</strong> em {dataHora(loaderData.pix.em)}: de {loaderData.pix.antes || "nenhuma"} para {loaderData.pix.depois || "nenhuma"}. Se você não pediu, corrija em{" "}
              <Link to="/admin/ajustes" className="underline underline-offset-4">
                Ajustes
              </Link>{" "}
              e bloqueie a pessoa em{" "}
              <Link to="/admin/equipe" className="underline underline-offset-4">
                Equipe
              </Link>
              .
            </p>
            <Form method="post" action="/admin/ajustes">
              <button name="acao" value="pix-ok" className="py-2 font-semibold underline underline-offset-4">
                A mudança está certa
              </button>
            </Form>
          </div>
        </aside>
      )}
      <div className="caixa py-10">
        <Outlet />
      </div>
      </div>
      <BarraAgencia menu={menu} ativo={ativo} />
      <Perguntas />
    </div>
  );
}
