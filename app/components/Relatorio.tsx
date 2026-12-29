// Relatório do mês, igual para o cliente e para a agência.
import { Link } from "react-router";
import { dataCurta, nomeMes } from "~/lib/financeiro";
import type { Relatorio } from "~/lib/relatorio.server";
import { Valor } from "./Contratacao";

const inicial = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function RelatorioMes({ r, meses }: { r: Relatorio; meses: string[] }) {
  const n = (v: number) => v.toLocaleString("pt-BR");
  return (
    <article className="max-w-[60rem]">
      <h1 className="t2 break-words">{r.site}</h1>
      <p className="lide mt-3 text-cinza">Relatório de {nomeMes(r.mes)}</p>
      <nav aria-label="Escolher o mês" className="mt-6 flex flex-wrap gap-2 print:hidden">
        {meses.map((m) => (
          <Link key={m} to={`?mes=${m}`} preventScrollReset aria-current={m === r.mes ? "page" : undefined} className={`border-2 border-preto px-3 py-1.5 font-semibold ${m === r.mes ? "bg-preto text-white" : "hover:bg-menta"}`}>
            {inicial(nomeMes(m).replace(" de ", " "))}
          </Link>
        ))}
      </nav>
      <dl className="mt-10 flex flex-wrap gap-x-16 gap-y-6 bg-menta p-6">
        {r.visitas !== null && <Valor t="Vezes que o site foi aberto" v={n(r.visitas)} />}
        {r.noAr !== null && <Valor t="Das verificações, o site respondeu" v={`${n(r.noAr)}%`} />}
        <Valor t={r.chamados === 1 ? "Pedido de ajuda atendido" : "Pedidos de ajuda atendidos"} v={n(r.chamados)} />
      </dl>
      <section className="mt-12">
        <h2 className="t3">O que foi feito</h2>
        {r.trabalhos.length ? (
          <ol className="mt-5 grid gap-4 border-l-4 border-verde pl-5">
            {r.trabalhos.map((t) => (
              <li key={t.id}>
                <p className="break-words">{t.texto}</p>
                <time dateTime={t.dia} className="text-[0.95rem] text-cinza">
                  {dataCurta(t.dia)}
                </time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-cinza">Nenhuma mudança registrada neste mês. O site seguiu com acompanhamento e cópias de segurança.</p>
        )}
      </section>
      <p className="mt-10 max-w-[46rem] border-t border-linha pt-5 text-[0.95rem] text-cinza">
        Verificamos o site a cada 5 minutos. As aberturas contam cada vez que alguém abriu o site, sem contar robôs conhecidos e sem identificar ninguém.
      </p>
    </article>
  );
}
