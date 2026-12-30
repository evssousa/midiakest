// Dinheiro de todos os pedidos: o que conferir, o que está atrasado e o que vence.
import { data as resposta, Form, Link } from "react-router";
import type { Route } from "./+types/financeiro";
import { AcoesCobranca, AvisoCobranca } from "~/components/AcoesCobranca";
import { LinhaCobranca, Valor } from "~/components/Contratacao";
import { exigir, sameOrigin } from "~/lib/auth.server";
import { anotar } from "~/lib/equipe.server";
import { garantirMensalidades, lembretes, resumoFinanceiro, todasCobrancas } from "~/lib/contratacao.server";
import { DIAS_TOLERANCIA, hoje, limiteMensalidade, type Cobranca } from "~/lib/financeiro";
import { mpLigado, problemasDePagamento, resolverProblema } from "~/lib/mercadopago.server";
import { reais } from "~/lib/precos";

export async function loader({ request }: Route.LoaderArgs) {
  await exigir(request, "financeiro");
  await garantirMensalidades();
  const [lista, totais, problemas] = await Promise.all([todasCobrancas(), resumoFinanceiro(), problemasDePagamento()]);
  return { zaps: await lembretes(lista), lista, totais, problemas, mp: mpLigado(), hoje: hoje() };
}

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request, "financeiro");
  if (!sameOrigin(request)) throw resposta(null, { status: 403 });
  await resolverProblema(Number((await request.formData()).get("problema")) || 0);
  await anotar(eu, "Marcou um aviso de pagamento como resolvido", "/admin/financeiro");
  return null;
}

function Grupo({ titulo, itens, zaps = {} }: { titulo: string; itens: Cobranca[]; zaps?: Record<number, string> }) {
  if (!itens.length) return null;
  return (
    <section>
      <h2 className="t3 mb-4">{titulo}</h2>
      <ul className="border-t-2 border-preto">
        {itens.map((c) => (
          <LinhaCobranca key={`${c.id}${c.status}`} c={c} empresa recibo="/admin">
            <div className="grid gap-1 md:justify-items-end">
              <AcoesCobranca c={c} zap={zaps[c.id]} />
              <Link to={`/admin/briefing/${c.briefingId}/contratacao?parte=cobrancas`} className="justify-self-start py-2 text-[0.95rem] underline underline-offset-4 md:justify-self-end">
                Abrir o pedido
              </Link>
            </div>
          </LinhaCobranca>
        ))}
      </ul>
    </section>
  );
}

export default function Financeiro({ loaderData }: Route.ComponentProps) {
  const { zaps, lista, totais, problemas, mp, hoje } = loaderData;
  const abertas = lista.filter((c) => c.status === "aberta");
  const semAviso = abertas.filter((c) => !c.informadoEm);
  const passou = (c: Cobranca) => !!limiteMensalidade(c, hoje)?.passou;
  const pagas = lista.filter((c) => c.status === "paga");
  return (
    <>
      <AvisoCobranca />
      <h1 className="t2">Pagamentos</h1>
      <dl className="mt-8 flex flex-wrap gap-x-16 gap-y-6 bg-menta p-6">
        <Valor t="A receber" v={reais(totais.receber)} />
        <Valor t="Atrasado" v={reais(totais.atrasado)} alerta={totais.atrasado > 0} />
        <Valor t="Recebido neste mês" v={reais(totais.recebido)} />
      </dl>
      <p className="mt-5 max-w-[46rem] text-cinza">
        {mp ? "Mercado Pago ligado: os pagamentos são confirmados sozinhos." : "Mercado Pago desligado: o cliente paga por Pix, avisa, e você confirma aqui."}
      </p>
      {problemas.length > 0 && (
        <section className="mt-10 border-2 border-erro p-6">
          <h2 className="t3">Pagamentos que precisam de você</h2>
          <ul className="mt-4 grid gap-4">
            {problemas.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
                <span className="max-w-[46rem] break-words">{p.texto}</span>
                <Form method="post" preventScrollReset>
                  <button name="problema" value={p.id} className="py-2 font-semibold underline underline-offset-4">
                    Já resolvi
                  </button>
                </Form>
              </li>
            ))}
          </ul>
        </section>
      )}
      {lista.length === 0 && <p className="lide mt-10 text-cinza">Nenhuma cobrança ainda. Elas nascem quando um cliente assina o termo, ou em cada pedido, na parte Proposta e pagamentos.</p>}
      <div className="mt-14 grid gap-14">
        <Grupo titulo="Para conferir: o cliente avisou que pagou" itens={abertas.filter((c) => c.informadoEm)} />
        <Grupo titulo={`Mensalidades com mais de ${DIAS_TOLERANCIA} dias de atraso: o site sai do ar`} zaps={zaps} itens={semAviso.filter(passou)} />
        <Grupo titulo="Atrasadas" zaps={zaps} itens={semAviso.filter((c) => c.vencimento < hoje && !passou(c))} />
        <Grupo titulo="A vencer" zaps={zaps} itens={semAviso.filter((c) => c.vencimento >= hoje)} />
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
