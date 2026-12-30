// Uma tela longa em partes: só uma aparece por vez. As outras ficam escondidas, sem perder o que foi escrito nelas.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";

export interface Aba {
  id: string;
  l: string;
  n?: number;
}
/** `retorno`: resposta do último envio. Com campo marcado em vermelho, abre a parte dele e leva até lá. */
export function useAbas(itens: Aba[], inicial = itens[0].id, retorno?: unknown) {
  const pedida = useSearchParams()[0].get("parte");
  const valida = (id: string | null) => itens.find((i) => i.id === id)?.id;
  const [aba, setAba] = useState(valida(pedida) ?? inicial);
  useEffect(() => {
    const v = valida(pedida);
    if (v) setAba(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedida]);
  const alvo = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const campo = retorno ? document.querySelector<HTMLElement>('[aria-invalid="true"]') : null;
    if (!campo) return;
    const dona = campo.closest<HTMLElement>("[data-aba]")?.dataset.aba;
    if (dona) setAba(dona);
    alvo.current = campo;
  }, [retorno]);
  // Sem dependências: o campo só recebe o foco no desenho em que a parte dele já aparece.
  useEffect(() => {
    if (!alvo.current?.getClientRects().length) return;
    alvo.current.focus();
    alvo.current.scrollIntoView({ block: "center" });
    alvo.current = null;
  });
  // A aba aberta pode sumir da lista depois de um envio.
  return { itens, aba: valida(aba) ?? itens[0].id, setAba };
}
export function Abas({ itens, aba, setAba, rotulo }: ReturnType<typeof useAbas> & { rotulo: string }) {
  if (itens.length < 2) return null;
  return (
    <div role="group" aria-label={rotulo} className="mt-7 flex flex-wrap gap-2">
      {itens.map((i) => (
        <button key={i.id} type="button" aria-pressed={i.id === aba} onClick={() => setAba(i.id)} className={`min-h-12 border-2 border-preto px-4 py-2 text-left font-semibold ${i.id === aba ? "bg-preto text-white" : "hover:bg-menta"}`}>
          {i.l}
          {i.n !== undefined && ` ${i.n}`}
        </button>
      ))}
    </div>
  );
}
export const Parte = ({ id, aba, className, children }: { id: string; aba: string; className?: string; children: ReactNode }) => (
  <div data-aba={id} hidden={id !== aba} className={id === aba ? className : undefined}>
    {children}
  </div>
);

/** Formulário de criar, atrás de um botão. `aberto`: já nasce aberto (lista vazia ou erro no último envio). */
export const Criar = ({ botao, aberto, children }: { botao: string; aberto?: boolean; children: ReactNode }) => (
  <details open={aberto || undefined} className="group mt-8">
    <summary className="btn btn-preto mx-1 list-none [&::-webkit-details-marker]:hidden">{botao}</summary>
    <div className="mt-7">{children}</div>
  </details>
);
