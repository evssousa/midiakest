// Dinheiro de todos os pedidos: o que conferir, o que está atrasado e o que vence.
import { Link } from "react-router";
import type { Route } from "./+types/financeiro";
import { AcoesCobranca } from "~/components/AcoesCobranca";
import { LinhaCobranca, Valor } from "~/components/Contratacao";
import { requireAdmin } from "~/lib/auth.server";
import { garantirMensalidades, resumoFinanceiro, todasCobrancas } from "~/lib/contratacao.server";
import { DIAS_TOLERANCIA, hoje, limiteMensalidade, type Cobranca } from "~/lib/financeiro";
import { reais } from "~/lib/precos";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  await garantirMensalidades();
  const [lista, totais] = await Promise.all([todasCobrancas(), resumoFinanceiro()]);
  return { lista, totais, hoje: hoje() };
}

function Grupo({ titulo, itens }: { titulo: string; itens: Cobranca[] }) {
  if (!itens.length) return null;
  return (
    <section>
      <h2 className="t3 mb-4">{titulo}</h2>
      <ul className="border-t-2 border-preto">
        {itens.map((c) => (
          <LinhaCobranca key={`${c.id}${c.status}`} c={c} empresa>
            <div className="grid gap-1 md:justify-items-end">
              <AcoesCobranca c={c} />
              <Link to={`/admin/briefing/${c.briefingId}/contratacao`} className="justify-self-start py-1 text-[0.95rem] underline underline-offset-4 md:justify-self-end">
                Abrir contratação
              </Link>
            </div>
          </LinhaCobranca>
        ))}
      </ul>
    </section>
  );
}

export default function Financeiro({ loaderData }: Route.ComponentProps) {
  const { lista, totais, hoje } = loaderData;
  const abertas = lista.filter((c) => c.status === "aberta");
  const semAviso = abertas.filter((c) => !c.informadoEm);
  const passou = (c: Cobranca) => !!limiteMensalidade(c, hoje)?.passou;
  const pagas = lista.filter((c) => c.status === "paga");
  return (
    <>
      <h1 className="t2">Financeiro</h1>
      <dl className="mt-8 flex flex-wrap gap-x-16 gap-y-6 bg-menta p-6">
        <Valor t="A receber" v={reais(totais.receber)} />
        <Valor t="Atrasado" v={reais(totais.atrasado)} alerta={totais.atrasado > 0} />
        <Valor t="Recebido neste mês" v={reais(totais.recebido)} />
      </dl>
      {lista.length === 0 && <p className="lide mt-10 text-cinza">Nenhuma cobrança ainda. Elas nascem quando um cliente assina o contrato, ou na tela de contratação de cada pedido.</p>}
      <div className="mt-14 grid gap-14">
        <Grupo titulo="Para conferir: o cliente avisou que pagou" itens={abertas.filter((c) => c.informadoEm)} />
        <Grupo titulo={`Mensalidades com mais de ${DIAS_TOLERANCIA} dias de atraso: o site pode sair do ar`} itens={semAviso.filter(passou)} />
        <Grupo titulo="Atrasadas" itens={semAviso.filter((c) => c.vencimento < hoje && !passou(c))} />
        <Grupo titulo="A vencer" itens={semAviso.filter((c) => c.vencimento >= hoje)} />
        {pagas.length > 0 && (
          <details>
            <summary className="py-2 font-semibold underline underline-offset-4">Ver as pagas</summary>
            <div className="mt-6">
              <Grupo titulo="Pagas" itens={pagas} />
            </div>
          </details>
        )}
      </div>
    </>
  );
}
