import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/lista";
import { requireAdmin } from "~/lib/auth.server";
import { STATUS, type StatusId } from "~/lib/briefing";
import { data, dataHora } from "~/lib/datas";
import { estimativaCurta } from "~/lib/precos";
import { TIPO_LABEL, type TipoId } from "~/lib/site";
import { listarBriefings } from "~/lib/store.server";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const lista = await listarBriefings();
  return { lista: lista.map(({ id, protocolo, status, nome, empresa, tipo, plano, criadoEm, origem, estimativa }) => ({ id, valor: estimativa ? estimativaCurta(estimativa, plano) : "", protocolo, status, nome, empresa, tipo, criadoEm, campanha: origem.utm_campaign ?? origem.utm_source ?? origem.referencia ?? "" })) };
}

export default function Lista({ loaderData }: Route.ComponentProps) {
  const [params] = useSearchParams();
  const filtro = params.get("status");
  const { lista } = loaderData;
  const itens = lista.filter((b) => !filtro || b.status === filtro);
  return (
    <>
      <h1 className="t2">Briefings</h1>
      <nav aria-label="Filtrar por situação" className="mt-6 flex flex-wrap gap-2">
        {[["", "Todos"] as const, ...Object.entries(STATUS)].map(([id, l]) => {
          const ativo = (filtro ?? "") === id;
          return (
            <Link key={id} to={id ? `?status=${id}` : "/admin"} aria-current={ativo ? "page" : undefined} className={`border-2 border-preto px-4 py-2 font-semibold ${ativo ? "bg-preto text-white" : "hover:bg-menta"}`}>
              {l} {id ? lista.filter((b) => b.status === id).length : lista.length}
            </Link>
          );
        })}
      </nav>
      {itens.length === 0 ? (
        <p className="lide mt-10 text-cinza">{lista.length ? "Nenhum briefing nesta situação." : "Nenhum briefing ainda. Os pedidos enviados pelo site aparecem aqui."}</p>
      ) : (
        <ul className="mt-8 border-t-2 border-preto">
          {itens.map((b) => (
            <li key={b.id} className="border-b border-linha">
              <Link to={`/admin/briefing/${b.id}`} className="grid gap-x-6 gap-y-1 py-4 hover:bg-menta md:grid-cols-[1.5fr_1fr_1fr_auto] md:items-center md:px-3">
                <span>
                  <strong className="text-lg">{b.empresa}</strong>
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
                <span className={`justify-self-start px-3 py-1 font-semibold ${b.status === "novo" ? "bg-verde" : "bg-menta"}`}>{STATUS[b.status as StatusId] ?? b.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
