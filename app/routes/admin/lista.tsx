import { Link, redirect, useSearchParams } from "react-router";
import type { Route } from "./+types/lista";
import { Novas } from "~/components/Painel";
import { ehComigo, inicioDe } from "~/lib/acessos";
import { exigir, numeroDe } from "~/lib/auth.server";
import { lerContratacao } from "~/lib/contratacao.server";
import { data, dataHora } from "~/lib/datas";
import { colegas } from "~/lib/equipe.server";
import { dataCurta, hoje } from "~/lib/financeiro";
import { nomeNoPainel, situacao } from "~/lib/pedidos";
import { estimativaCurta } from "~/lib/precos";
import { TIPO_LABEL, type TipoId } from "~/lib/site";
import { listarBriefings } from "~/lib/store.server";

export async function loader({ request }: Route.LoaderArgs) {
  const eu = await exigir(request);
  const pode = (a: (typeof eu.acessos)[number]) => eu.acessos.includes(a);
  if (!pode("pedidos")) throw redirect(inicioDe(eu.acessos));
  const valores = pode("propostas") || pode("financeiro");
  const [lista, equipe] = await Promise.all([listarBriefings(), colegas()]);
  const esperando = lista.filter((b) => b.status === "assinatura").length;
  return {
    origens: valores,
    semContrato: pode("ajustes") && esperando > 0 && !(await lerContratacao()).liberado ? esperando : 0,
    lista: lista.map(({ id, status, nome, empresa, tipo, plano, criadoEm, origem, estimativa, novas, responsavel, prazo, extras }) => ({
      id, status, nome, empresa, tipo, criadoEm,
      novas: pode("recados") ? novas : 0,
      extras: pode("desenvolver") ? extras : 0,
      // Com uma pessoa escolhida, o pedido espera por ela; sem ninguém, por quem tem a função.
      comigo: situacao(status).vez === "agencia" && (responsavel === null ? ehComigo(status, eu.acessos) : responsavel === numeroDe(eu)),
      com: responsavel === numeroDe(eu) ? "você" : (equipe.find((c) => c.id === responsavel)?.nome ?? ""),
      prazo: situacao(status).vez === "agencia" ? prazo : "",
      atrasado: situacao(status).vez === "agencia" && prazo !== "" && prazo < hoje(),
      valor: valores && estimativa ? estimativaCurta(estimativa, plano) : "",
      campanha: origem.utm_campaign ?? origem.utm_source ?? origem.referencia ?? "",
    })),
  };
}

type Item = Route.ComponentProps["loaderData"]["lista"][number];
const FILTROS: { id: string; l: string; vazio: string; vale: (b: Item) => boolean }[] = [
  { id: "", l: "Esperando você", vazio: "Nada esperando por você agora.", vale: (b) => b.comigo || b.novas > 0 || b.extras > 0 },
  { id: "equipe", l: "Com outra pessoa da equipe", vazio: "Nenhum pedido com outra pessoa da equipe.", vale: (b) => situacao(b.status).vez === "agencia" && !b.comigo },
  { id: "cliente", l: "Esperando o cliente", vazio: "Nenhum pedido esperando o cliente.", vale: (b) => situacao(b.status).vez === "cliente" },
  { id: "encerrados", l: "Encerrados e pausados", vazio: "Nenhum pedido encerrado ou pausado.", vale: (b) => situacao(b.status).vez === null },
  { id: "todos", l: "Todos", vazio: "Nenhum pedido ainda. Os briefings enviados pelo site aparecem aqui.", vale: () => true },
];

export default function Lista({ loaderData }: Route.ComponentProps) {
  const [params] = useSearchParams();
  const { lista } = loaderData;
  const ver = params.get("ver") ?? "";
  const filtros = FILTROS.filter((f) => f.id !== "equipe" || ver === "equipe" || lista.some(f.vale));
  const filtro = filtros.find((f) => f.id === ver) ?? filtros[0];
  const itens = lista.filter(filtro.vale);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h1 className="t2">Pedidos</h1>
        {loaderData.origens && (
          <Link to="/admin/origens" className="ligacao py-1">
            De onde vêm os pedidos
          </Link>
        )}
      </div>
      {loaderData.semContrato > 0 && (
        <p className="mt-6 max-w-[48rem] border-l-8 border-erro bg-menta p-4">
          {loaderData.semContrato === 1 ? "Um cliente aceitou a proposta e espera o termo." : `${loaderData.semContrato} clientes aceitaram a proposta e esperam o termo.`} Complete os dados e libere a assinatura em{" "}
          <Link to="/admin/ajustes" className="ligacao">
            Ajustes
          </Link>
          .
        </p>
      )}
      <nav aria-label="Filtrar pedidos" className="mt-6 flex flex-wrap gap-2">
        {filtros.map((f) => (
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
                <span className="grid justify-items-start gap-1">
                  <span className={`px-3 py-1 font-semibold ${situacao(b.status).vez === "agencia" ? "bg-verde" : "bg-menta"}`}>{nomeNoPainel(b.status)}</span>
                  {b.extras > 0 && <span className="font-semibold">{b.extras === 1 ? "1 extra para fazer" : `${b.extras} extras para fazer`}</span>}
                  {b.com && <span className="text-[0.95rem] text-cinza">Com {b.com}</span>}
                  {b.prazo && <span className={`text-[0.95rem] ${b.atrasado ? "font-semibold text-erro" : "text-cinza"}`}>{b.atrasado ? `Atrasado desde ${dataCurta(b.prazo)}` : `Prazo ${dataCurta(b.prazo)}`}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
