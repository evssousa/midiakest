import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/lista";
import { Novas } from "~/components/Painel";
import { requireAdmin } from "~/lib/auth.server";
import { data, dataHora } from "~/lib/datas";
import { nomeNoPainel, situacao } from "~/lib/pedidos";
import { estimativaCurta } from "~/lib/precos";
import { TIPO_LABEL, type TipoId } from "~/lib/site";
import { listarBriefings } from "~/lib/store.server";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const lista = await listarBriefings();
  return {
    lista: lista.map(({ id, status, nome, empresa, tipo, plano, criadoEm, origem, estimativa, novas }) => ({
      id, status, nome, empresa, tipo, criadoEm, novas,
      valor: estimativa ? estimativaCurta(estimativa, plano) : "",
      campanha: origem.utm_campaign ?? origem.utm_source ?? origem.referencia ?? "",
    })),
  };
}

type Item = Route.ComponentProps["loaderData"]["lista"][number];
const FILTROS: { id: string; l: string; vazio: string; vale: (b: Item) => boolean }[] = [
  { id: "", l: "Esperando você", vazio: "Nada esperando por você agora.", vale: (b) => situacao(b.status).vez === "agencia" || b.novas > 0 },
  { id: "cliente", l: "Esperando o cliente", vazio: "Nenhum pedido esperando o cliente.", vale: (b) => situacao(b.status).vez === "cliente" },
  { id: "encerrados", l: "Encerrados e pausados", vazio: "Nenhum pedido encerrado ou pausado.", vale: (b) => situacao(b.status).vez === null },
  { id: "todos", l: "Todos", vazio: "Nenhum pedido ainda. Os briefings enviados pelo site aparecem aqui.", vale: () => true },
];

export default function Lista({ loaderData }: Route.ComponentProps) {
  const [params] = useSearchParams();
  const filtro = FILTROS.find((f) => f.id === (params.get("ver") ?? "")) ?? FILTROS[0];
  const { lista } = loaderData;
  const itens = lista.filter(filtro.vale);
  return (
    <>
      <h1 className="t2">Pedidos</h1>
      <nav aria-label="Filtrar pedidos" className="mt-6 flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Link key={f.id} to={f.id ? `?ver=${f.id}` : "/admin"} aria-current={f === filtro ? "page" : undefined} className={`border-2 border-preto px-4 py-2 font-semibold ${f === filtro ? "bg-preto text-white" : "hover:bg-menta"}`}>
            {f.l} {lista.filter(f.vale).length}
          </Link>
        ))}
      </nav>
      {itens.length === 0 ? (
        <p className="lide mt-10 text-cinza">{filtro.vazio}</p>
      ) : (
        <ul className="mt-8 border-t-2 border-preto">
          {itens.map((b) => (
            <li key={b.id} className="border-b border-linha">
              <Link to={`/admin/briefing/${b.id}`} className="grid gap-x-6 gap-y-1 py-4 hover:bg-menta md:grid-cols-[1.3fr_1.4fr_7rem_14rem] md:items-center md:px-3">
                <span className="min-w-0">
                  <span className="flex items-center gap-3 text-lg font-semibold break-words">
                    {b.empresa}
                    {b.novas > 0 && <Novas n={b.novas} rotulo="recados novos" />}
                  </span>
                  <span className="block text-cinza">{b.nome}</span>
                </span>
                <span>
                  {TIPO_LABEL[b.tipo as TipoId] ?? "Ainda não sabe"}
                  {b.valor && <span className="block text-[0.95rem] text-cinza">{b.valor}</span>}
                  {b.campanha && <span className="block text-[0.95rem] text-cinza">Veio de {b.campanha}</span>}
                </span>
                <time dateTime={b.criadoEm} title={dataHora(b.criadoEm)} className="text-cinza">
                  {data(b.criadoEm)}
                </time>
                <span className={`justify-self-start px-3 py-1 font-semibold ${situacao(b.status).vez === "agencia" ? "bg-verde" : "bg-menta"}`}>{nomeNoPainel(b.status)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
