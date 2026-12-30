// Botões da agência em cada cobrança. Todos enviam para a tela de contratação do pedido.
import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { FORMAS, type Cobranca } from "~/lib/financeiro";
import { reais } from "~/lib/precos";
import { pedeAntes } from "./Pergunta";
import { BotaoZap } from "./Zap";

const MENOR = "py-2 font-semibold underline underline-offset-4";

type Retorno = { ok: string; erro: string };
/** Uma chave só para a lista: a linha muda de grupo ao ser paga, e o aviso continua na tela. */
const CHAVE = "cobranca";
/** Resultado do último botão das cobranças, fixo embaixo por alguns segundos. */
export function AvisoCobranca() {
  const f = useFetcher<Retorno>({ key: CHAVE });
  const [r, setR] = useState<Retorno | null>(null);
  useEffect(() => {
    if (f.state !== "idle" || !f.data) return;
    setR(f.data);
    const t = setTimeout(() => setR(null), f.data.erro ? 12_000 : 6_000);
    return () => clearTimeout(t);
  }, [f.state, f.data]);
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-40 grid justify-items-center px-5 pb-6 max-lg:pb-24 empty:hidden print:hidden">
      {r && <p className={`px-6 py-4 font-semibold ${r.erro ? "bg-erro text-white" : "bg-verde text-preto"}`}>{r.erro || r.ok}</p>}
    </div>
  );
}

export function AcoesCobranca({ c, credito = 0, zap }: { c: Cobranca; credito?: number; zap?: string }) {
  const f = useFetcher<Retorno>({ key: CHAVE });
  const ocupado = f.state !== "idle";
  const acao = `/admin/briefing/${c.briefingId}/contratacao`;
  if (c.status !== "aberta")
    return (
      <f.Form method="post" action={acao}>
        <input type="hidden" name="acao" value="reabrir" />
        <input type="hidden" name="cobranca" value={c.id} />
        <button className={MENOR} disabled={ocupado} onClick={pedeAntes({ titulo: "Reabrir esta cobrança?", texto: `"${c.descricao}" volta a ficar em aberto. A situação do pedido não volta sozinha.`, sim: "Reabrir" })}>
          Reabrir
        </button>
      </f.Form>
    );
  return (
    <div className="grid gap-2 md:justify-items-end">
      {zap && (
        <BotaoZap endereco={zap} className="btn-p mx-1 justify-self-start md:justify-self-end">
          Cobrar pelo WhatsApp
        </BotaoZap>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <f.Form method="post" action={acao} className="flex flex-wrap items-center gap-4" data-livre>
          <input type="hidden" name="acao" value="confirmar" />
          <input type="hidden" name="cobranca" value={c.id} />
          <select name="forma" aria-label="Forma de pagamento" className="entrada !min-h-11 !w-auto !py-1.5">
            {FORMAS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {c.multa > 0 && (
            <label className="flex items-center gap-2">
              <input type="checkbox" name="multa" defaultChecked className="h-5 w-5 accent-verde-escuro" />
              Recebi a multa de {reais(c.multa)}
            </label>
          )}
          <button className="btn btn-preto btn-p" disabled={ocupado} onClick={pedeAntes({ titulo: "O dinheiro já entrou?", texto: `Confirme só depois de ver ${reais(c.valor)}${c.multa ? ` (ou ${reais(c.valor + c.multa)}, com a multa)` : ""} na conta. O cliente recebe o aviso e o recibo.`, sim: "Sim, já entrou" })}>
            Confirmar recebimento
          </button>
        </f.Form>
        {c.informadoEm && (
          <f.Form method="post" action={acao}>
            <input type="hidden" name="acao" value="nao-recebi" />
            <input type="hidden" name="cobranca" value={c.id} />
            <button className={MENOR} disabled={ocupado} onClick={pedeAntes({ titulo: "O dinheiro não entrou?", texto: "A cobrança volta a contar como aberta, com o atraso que tiver.", sim: "Marcar que não recebi" })}>
              Não recebi
            </button>
          </f.Form>
        )}
        {credito > 0 && !c.informadoEm && c.valor > 0 && (
          <f.Form method="post" action={acao}>
            <input type="hidden" name="acao" value="credito" />
            <input type="hidden" name="cobranca" value={c.id} />
            <button className={MENOR} disabled={ocupado} onClick={pedeAntes({ titulo: "Usar o crédito do cliente?", texto: `${reais(Math.min(credito, c.valor))} saem do crédito e do valor de "${c.descricao}".`, sim: "Usar o crédito" })}>
              Usar crédito
            </button>
          </f.Form>
        )}
      </div>
      <details className="w-full md:text-right">
        <summary className="inline-block py-2 text-[0.95rem] underline underline-offset-4">Outras opções</summary>
        <f.Form method="post" action={acao} data-livre className="mt-2 flex flex-wrap items-center gap-4 md:justify-end">
          <input type="hidden" name="acao" value="link" />
          <input type="hidden" name="cobranca" value={c.id} />
          <input name="link" type="url" defaultValue={c.link} maxLength={500} placeholder="Link de pagamento, https://" aria-label="Link de pagamento, no lugar do Pix" className="entrada !min-h-11 !w-72 max-w-full !py-1.5" />
          <button className={MENOR} disabled={ocupado}>
            Salvar link
          </button>
        </f.Form>
        <div className="mt-2">
        <f.Form method="post" action={acao}>
          <input type="hidden" name="acao" value="cancelar" />
          <input type="hidden" name="cobranca" value={c.id} />
          <button className={`${MENOR} text-erro`} disabled={ocupado} onClick={pedeAntes({ titulo: "Cancelar esta cobrança?", texto: `O cliente deixa de ver "${c.descricao}".`, sim: "Cancelar a cobrança" })}>
            Cancelar
          </button>
        </f.Form>
        </div>
      </details>
    </div>
  );
}
