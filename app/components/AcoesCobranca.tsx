// Botões da agência em cada cobrança. Todos enviam para a tela de contratação do pedido.
import { useEffect, useState, type FormEvent } from "react";
import { useFetcher } from "react-router";
import { FORMAS, type Cobranca } from "~/lib/financeiro";
import { reais } from "~/lib/precos";

const pergunta = (t: string) => (e: FormEvent) => {
  if (!confirm(t)) e.preventDefault();
};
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
    <div role="status" className="fixed inset-x-0 bottom-0 z-40 grid justify-items-center px-5 pb-6 empty:hidden print:hidden">
      {r && <p className={`px-6 py-4 font-semibold ${r.erro ? "bg-erro text-white" : "bg-verde text-preto"}`}>{r.erro || r.ok}</p>}
    </div>
  );
}

export function AcoesCobranca({ c, credito = 0 }: { c: Cobranca; credito?: number }) {
  const f = useFetcher<Retorno>({ key: CHAVE });
  const ocupado = f.state !== "idle";
  const acao = `/admin/briefing/${c.briefingId}/contratacao`;
  if (c.status !== "aberta")
    return (
      <f.Form method="post" action={acao} onSubmit={pergunta(`Reabrir "${c.descricao}"? A situação do pedido não volta sozinha.`)}>
        <input type="hidden" name="acao" value="reabrir" />
        <input type="hidden" name="cobranca" value={c.id} />
        <button className={MENOR} disabled={ocupado}>
          Reabrir
        </button>
      </f.Form>
    );
  return (
    <div className="grid gap-2 md:justify-items-end">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <f.Form method="post" action={acao} className="flex flex-wrap items-center gap-4" onSubmit={pergunta(`Confirmar que ${reais(c.valor)}${c.multa ? ` (ou ${reais(c.valor + c.multa)} com a multa)` : ""} já entrou na conta?`)}>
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
          <button className="btn btn-preto btn-p" disabled={ocupado}>
            Confirmar recebimento
          </button>
        </f.Form>
        {c.informadoEm && (
          <f.Form method="post" action={acao} onSubmit={pergunta("Marcar que o dinheiro não entrou? A cobrança volta a contar como aberta, com o atraso que tiver.")}>
            <input type="hidden" name="acao" value="nao-recebi" />
            <input type="hidden" name="cobranca" value={c.id} />
            <button className={MENOR} disabled={ocupado}>
              Não recebi
            </button>
          </f.Form>
        )}
        {credito > 0 && !c.informadoEm && c.valor > 0 && (
          <f.Form method="post" action={acao} onSubmit={pergunta(`Abater ${reais(Math.min(credito, c.valor))} de crédito em "${c.descricao}"?`)}>
            <input type="hidden" name="acao" value="credito" />
            <input type="hidden" name="cobranca" value={c.id} />
            <button className={MENOR} disabled={ocupado}>
              Usar crédito
            </button>
          </f.Form>
        )}
        <f.Form method="post" action={acao} onSubmit={pergunta(`Cancelar "${c.descricao}"? O cliente deixa de ver esta cobrança.`)}>
          <input type="hidden" name="acao" value="cancelar" />
          <input type="hidden" name="cobranca" value={c.id} />
          <button className={`${MENOR} text-erro`} disabled={ocupado}>
            Cancelar
          </button>
        </f.Form>
      </div>
      <details className="w-full md:text-right">
        <summary className="inline-block py-2 text-[0.95rem] underline underline-offset-4">{c.link ? "Trocar o link de pagamento" : "Usar link de pagamento"}</summary>
        <f.Form method="post" action={acao} className="mt-2 flex flex-wrap items-center gap-4 md:justify-end">
          <input type="hidden" name="acao" value="link" />
          <input type="hidden" name="cobranca" value={c.id} />
          <input name="link" type="url" defaultValue={c.link} maxLength={500} placeholder="https://" aria-label="Link de pagamento" className="entrada !min-h-11 !w-72 max-w-full !py-1.5" />
          <button className={MENOR} disabled={ocupado}>
            Salvar link
          </button>
        </f.Form>
      </details>
    </div>
  );
}
