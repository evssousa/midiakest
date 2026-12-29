import { Link } from "react-router";
import type { Route } from "./+types/inicio";
import { ConviteAvisos } from "~/components/Avisos";
import { Copiar } from "~/components/Contratacao";
import { exigirCliente } from "~/lib/cliente.server";
import { cobrancasDoCliente, lerContratacao } from "~/lib/contratacao.server";
import { pedidosDoCliente } from "~/lib/conversa.server";
import { data } from "~/lib/datas";
import { codigoDo, lerIndicacao, porcento, saldoDo } from "~/lib/indicacoes.server";
import { conferindoTudo, situacaoDoCliente } from "~/lib/pedidos";
import { reais } from "~/lib/precos";
import { absoluteUrl, TIPO_LABEL, type TipoId } from "~/lib/site";
import { sitesDoCliente } from "~/lib/sites.server";

export async function loader({ request }: Route.LoaderArgs) {
  const c = await exigirCliente(request);
  const [pedidos, { ativo, creditoPct, descontoPct, teto }, saldo, sites, cobrancas, { liberado }] = await Promise.all([pedidosDoCliente(c.id), lerIndicacao(), saldoDo(c.id), sitesDoCliente(c.id), cobrancasDoCliente(c.id), lerContratacao()]);
  const noAr = Object.fromEntries(sites.map((s) => [s.briefingId, s.ligado]));
  return { nome: c.nome.split(" ")[0], saldo, pedidos: pedidos.map((p) => ({ ...p, noAr: noAr[p.id] as boolean | undefined, s: situacaoDoCliente(p.status, { conferindo: conferindoTudo(cobrancas.filter((x) => x.briefingId === p.id && x.status === "aberta")), semTermo: !liberado }) })), indique: ativo ? { credito: creditoPct ? porcento(creditoPct, teto, " do valor do projeto dela em crédito") : "", desconto: descontoPct ? porcento(descontoPct, teto, " de desconto no projeto") : "", link: absoluteUrl(`/?i=${await codigoDo(c.id)}`) } : null };
}

export default function Inicio({ loaderData }: Route.ComponentProps) {
  const { nome, pedidos, saldo, indique } = loaderData;
  // Primeiro o que depende do cliente.
  const ordem = [...pedidos].sort((a, b) => Number(b.s.vez === "cliente") - Number(a.s.vez === "cliente"));
  return (
    <>
    <ConviteAvisos lado="cliente" />
    <div className="caixa py-10 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className="t2">Olá, {nome}</h1>
        {pedidos.length > 0 && (
          <Link to="/briefing" className="ligacao py-2">
            Pedir outro projeto
          </Link>
        )}
      </div>
      {pedidos.length === 0 ? (
        <div className="mt-8 grid justify-items-start gap-6">
          <p className="lide text-cinza">Você ainda não tem pedidos nesta conta. Conte o que você precisa e ele aparece aqui.</p>
          <Link to="/briefing" className="btn btn-preto ml-1">
            Pedir um projeto
          </Link>
        </div>
      ) : (
        <ul className="mt-10 grid gap-5">
          {ordem.map((p) => {
            const { s } = p;
            const vez = s.vez === "cliente";
            // Projeto concluído com site ligado ao painel: o que importa é se o site está no ar.
            const site = p.status === "concluido" && p.noAr !== undefined;
            return (
              <li key={p.id}>
                <Link to={`/cliente/pedido/${p.protocolo}`} className={`group grid gap-x-10 gap-y-4 p-[clamp(1.5rem,3vw,2.5rem)] md:grid-cols-[1fr_1.2fr] md:items-center ${vez ? "bg-verde" : "bg-menta"}`}>
                  <span>
                    <span className="t3 block font-medium break-words group-hover:underline">{p.empresa}</span>
                    <span className="mt-1.5 block">
                      {TIPO_LABEL[p.tipo as TipoId] ?? "Projeto a definir"}{p.existente ? ", no painel desde " : ", pedido em "}
                      {data(p.criadoEm)}
                    </span>
                  </span>
                  <span>
                    <span className="flex flex-wrap items-center gap-3 text-xl font-semibold">
                      {site ? (p.noAr ? "Site no ar" : "Site fora do ar") : s.l}
                      {p.novas > 0 && <span className="bg-preto px-2.5 text-[0.95rem] leading-7 text-white">{p.novas === 1 ? "1 recado novo" : `${p.novas} recados novos`}</span>}
                    </span>
                    <span className="mt-1 block">{site ? (p.noAr ? "Abra para ver o relatório do mês e falar com a gente." : "Abra para ver o motivo.") : s.txt}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {(indique || saldo > 0) && (
        <section className="mt-14 max-w-[46rem] border-t-2 border-preto pt-6">
          <h2 className="t3">{indique ? "Indique a Mídia Kest" : "Seu crédito"}</h2>
          {indique && (
            <>
              <p className="mt-3">
                Mande o seu endereço para quem precisa de um site.
                {indique.desconto && ` A pessoa ganha ${indique.desconto}.`}
                {indique.credito && ` Você ganha ${indique.credito}, quando ela pagar a primeira parcela.`}
              </p>
              <div className="mt-5">
                <Copiar rotulo="Seu endereço de indicação" texto={indique.link} botao="Copiar endereço" />
              </div>
            </>
          )}
          {saldo > 0 && <p className="mt-5 bg-menta p-5 font-semibold">Você tem {reais(saldo)} de crédito. Para usar em uma cobrança, peça nos recados do pedido.</p>}
        </section>
      )}
    </div>
    </>
  );
}
