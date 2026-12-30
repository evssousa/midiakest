// Perguntas do painel em uma janela do próprio site, no lugar das do navegador. A janela mora na moldura: <Perguntas />.
import { useEffect, useId, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { useBlocker } from "react-router";

export interface Pergunta {
  titulo: string;
  texto?: string;
  /** O botão que faz. Diz o que acontece: "Apagar", e não "Sim". */
  sim: string;
  nao?: string;
  /** O caminho seguro é voltar: o botão dele fica em destaque. */
  seguro?: boolean;
}
type Pedido = Pergunta & { responder: (sim: boolean) => void };
let abrir: ((p: Pedido) => void) | null = null;
/** true: a pessoa apertou o botão que faz. */
export const perguntar = (p: Pergunta) => new Promise<boolean>((responder) => (abrir ? abrir({ ...p, responder }) : responder(false)));

/** Para um botão de formulário: pergunta antes de enviar. */
export const pedeAntes = (p: Pergunta) => (e: MouseEvent<HTMLButtonElement>) => {
  e.preventDefault();
  const botao = e.currentTarget;
  const form = botao.form;
  void perguntar(p).then((sim) => sim && form?.isConnected && form.requestSubmit(botao.isConnected ? botao : null));
};

export function Perguntas() {
  const [p, setP] = useState<Pedido | null>(null);
  const janela = useRef<HTMLDialogElement>(null);
  const sim = useRef(false);
  const id = useId();
  useEffect(() => {
    abrir = (novo) => {
      sim.current = false;
      setP((antes) => (antes?.responder(false), novo));
    };
    return () => void (abrir = null);
  }, []);
  useEffect(() => {
    if (p && !janela.current!.open) janela.current!.showModal();
  }, [p]);
  return (
    <dialog
      ref={janela}
      aria-labelledby={id}
      className="m-auto w-[min(30rem,calc(100%-2.5rem))] bg-white p-[clamp(1.5rem,5vw,2.5rem)] text-preto backdrop:bg-preto/70"
      onClick={(e) => e.target === e.currentTarget && janela.current!.close()}
      onClose={() => {
        p?.responder(sim.current);
        setP(null);
      }}
    >
      {p && (
        <>
          <h2 id={id} tabIndex={-1} className="t3 break-words outline-none">
            {p.titulo}
          </h2>
          {p.texto && <p className="mt-3 break-words">{p.texto}</p>}
          <div className={`mt-7 gap-3 px-1 ${p.seguro ? "flex flex-col-reverse" : "grid"}`}>
            <button
              type="button"
              className={`btn ${p.seguro ? "btn-linha" : "btn-preto"}`}
              onClick={() => {
                sim.current = true;
                janela.current!.close();
              }}
            >
              {p.sim}
            </button>
            <button type="button" className={`btn ${p.seguro ? "btn-preto" : "btn-linha"}`} onClick={() => janela.current!.close()}>
              {p.nao ?? "Voltar"}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

/**
 * Pergunta antes de sair da tela com texto por salvar. Vale para todos os formulários da área que recebe as duas funções:
 * escrever marca o formulário, enviar desmarca. Se o envio voltou com erro, o texto continua por salvar. Formulário com `data-livre` não conta (escolhas de uma ação, sem texto).
 */
export function useTextoPorSalvar() {
  const mexidos = useRef(new Set<HTMLFormElement>());
  const enviados = useRef(new Set<HTMLFormElement>());
  const voltou = (f: HTMLFormElement) => [...f.querySelectorAll('[role="alert"], [aria-invalid="true"]')].some((e) => e.matches("[aria-invalid]") || e.textContent);
  const tem = () => [...mexidos.current].some((f) => f.isConnected) || [...enviados.current].some((f) => f.isConnected && voltou(f));
  const preso = useBlocker(({ currentLocation: a, nextLocation: b }) => a.pathname !== b.pathname && tem());
  useEffect(() => {
    if (preso.state !== "blocked") return;
    void perguntar({ titulo: "Sair sem salvar?", texto: "O que você escreveu nesta tela se perde.", sim: "Sair sem salvar", nao: "Continuar aqui", seguro: true }).then((sim) => {
      if (!sim) return preso.reset();
      mexidos.current.clear();
      enviados.current.clear();
      preso.proceed();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preso.state]);
  useEffect(() => {
    const segura = (e: BeforeUnloadEvent) => tem() && e.preventDefault();
    addEventListener("beforeunload", segura);
    return () => removeEventListener("beforeunload", segura);
  }, []);
  return {
    onInput: (e: FormEvent) => {
      const f = (e.target as HTMLInputElement).form;
      if (f?.getAttribute("method") === "post" && !("livre" in f.dataset)) mexidos.current.add(f);
    },
    onSubmit: (e: FormEvent) => {
      const f = e.target as HTMLFormElement;
      if (mexidos.current.delete(f)) enviados.current.add(f);
    },
  };
}
