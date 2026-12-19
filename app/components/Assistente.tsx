// Assistente de ajuda: a conversa, o botão flutuante que a abre e o botão "Tirar uma dúvida" das páginas.
import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { useLocation } from "react-router";
import type { EstadoAssistente, Fala } from "~/lib/assistente.server";
import { PAGINAS, PERGUNTA_MAX } from "~/lib/ajuda";
import { Link } from "./Elo";
import { Marca } from "./ui";

const SUGESTOES = {
  site: ["Quanto custa um site?", "Em quanto tempo fica pronto?", "Qual é a diferença entre site entregue e site cuidado?"],
  cliente: ["Como pago uma parcela?", "Como vejo o protótipo e peço ajustes?", "Meu site está com problema. O que eu faço?"],
};
const SEM_REDE = "A resposta não chegou. Confira a sua internet e envie de novo.";

interface Props {
  /** Conversa já carregada pela página. Sem ela, o componente busca ao abrir. */
  inicial?: EstadoAssistente;
  cliente?: boolean;
  /** Pergunta que já chega escrita no campo. */
  comeco?: string;
  /** Avisa a página quando há uma conversa, para oferecer o envio junto com o chamado. */
  aoConversar?: () => void;
  aoSair?: () => void;
  className?: string;
}

export function Assistente({ inicial, cliente, comeco = "", aoConversar, aoSair, className = "" }: Props) {
  const [estado, setEstado] = useState<EstadoAssistente | null>(inicial ?? null);
  const [texto, setTexto] = useState(comeco);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const rolo = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const pessoa = cliente ? "/cliente/ajuda#pessoa" : "/ajuda#pessoa";

  useEffect(() => {
    if (inicial) return;
    let saiu = false;
    fetch("/assistente")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .catch(() => ({ falas: [], ia: false }))
      .then((e: EstadoAssistente) => !saiu && setEstado(e));
    return () => void (saiu = true);
  }, [inicial]);

  const n = estado?.falas.length ?? 0;
  // Só o painel rola, nunca a página.
  useEffect(() => {
    if (n || ocupado) rolo.current?.scrollTo({ top: rolo.current.scrollHeight });
  }, [n, ocupado]);

  async function enviar(pergunta: string) {
    const t = pergunta.trim();
    if (!t || ocupado || !estado) return;
    setErro("");
    setOcupado(true);
    setTexto("");
    const antes = estado.falas;
    setEstado({ ...estado, falas: [...antes, { autor: "pessoa", texto: t }] });
    let falha = SEM_REDE;
    try {
      const r = await fetch("/assistente", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: t }) });
      const j = (await r.json()) as { fala?: Fala; erro?: string };
      if (j.fala) {
        setEstado({ ...estado, falas: [...antes, { autor: "pessoa", texto: t }, j.fala] });
        aoConversar?.();
        falha = "";
      } else if (j.erro) falha = j.erro;
    } catch {
      // sem rede ou resposta ilegível: a pergunta volta para o campo
    }
    if (falha) {
      setErro(falha);
      setEstado({ ...estado, falas: antes });
      setTexto(t);
    }
    setOcupado(false);
    campo.current?.focus({ preventScroll: true });
  }
  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    void enviar(texto);
  };

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div ref={rolo} data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
        <p className="text-[0.95rem] text-cinza">
          {estado?.ia ? (
            <>
              Quem responde é um robô com inteligência artificial do Google, e ele pode errar. O Google pode ler e usar estas mensagens: não escreva nomes, documentos nem outros dados pessoais.{" "}
            </>
          ) : (
            <>Quem responde é um robô, com respostas prontas da agência. Não escreva dados pessoais aqui. </>
          )}
          <Link to="/privacidade" className="underline underline-offset-2" onClick={aoSair}>
            Privacidade
          </Link>
        </p>
        <div role="log" aria-label="Conversa com o assistente" className="mt-5 grid gap-3">
          {estado && n === 0 && (
            <>
              <p className="justify-self-start border-2 border-linha p-4">Olá! Qual é a sua dúvida?</p>
              <ul className="mt-1 grid justify-items-start gap-2">
                {SUGESTOES[cliente ? "cliente" : "site"].map((s) => (
                  <li key={s}>
                    <button type="button" className="border-2 border-preto px-3 py-2 text-left font-medium hover:bg-menta" onClick={() => void enviar(s)}>
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {estado?.falas.map((f, i) => (
            <div key={i} className={`max-w-[34rem] p-4 ${f.autor === "pessoa" ? "ml-8 justify-self-end bg-menta" : "mr-8 justify-self-start border-2 border-linha"}`}>
              <span className="sr-only">{f.autor === "pessoa" ? "Você: " : "Assistente: "}</span>
              <p className="break-words whitespace-pre-line">{f.texto}</p>
              {f.link && PAGINAS[f.link] && (
                <p className="mt-2">
                  <Link to={f.link} className="ligacao" onClick={aoSair}>
                    {PAGINAS[f.link]}
                  </Link>
                </p>
              )}
              {(f.fonte === "nenhuma" || f.fonte === "pessoa") && (
                <p className="mt-2">
                  <Link to={pessoa} className="ligacao" onClick={aoSair}>
                    Falar com uma pessoa
                  </Link>
                </p>
              )}
            </div>
          ))}
          {ocupado && (
            <p className="digita justify-self-start border-2 border-linha p-4" aria-label="O assistente está escrevendo">
              <i />
              <i />
              <i />
            </p>
          )}
        </div>
      </div>
      <form onSubmit={aoEnviar} className="border-t-2 border-preto p-4">
        {erro && (
          <p role="alert" className="mb-2 font-semibold text-erro">
            {erro}
          </p>
        )}
        <div className="flex items-end gap-3">
          <textarea
            ref={campo}
            name="pergunta"
            aria-label="Sua pergunta"
            rows={1}
            maxLength={PERGUNTA_MAX}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void enviar(texto);
              }
            }}
            placeholder="Escreva a sua pergunta"
            className="entrada max-h-36 !min-h-12 flex-1 !resize-none"
          />
          <button className="btn btn-preto btn-p mr-1 !min-h-12" disabled={ocupado || !estado}>
            Enviar
          </button>
        </div>
        <Link to={pessoa} className="ligacao mt-3 inline-block py-1" onClick={aoSair}>
          Falar com uma pessoa
        </Link>
      </form>
    </div>
  );
}

// ───────────── Botão flutuante e janela ─────────────

const ABRIR = "mk:ajuda";

const Balao = ({ className = "h-6 w-6" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
    <path d="M5.5 3H23l-3.4 13.5h-8L5.8 21.5l1.2-5H1.8Z" />
  </svg>
);

/** Fica em todas as páginas públicas. A conversa só é buscada quando a pessoa abre. */
export function AjudaFlutuante() {
  const janela = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState<{ comeco: string } | null>(null);
  const { pathname } = useLocation();
  const fechar = () => janela.current?.close();

  useEffect(() => {
    const abre = (e: Event) => {
      e.preventDefault();
      setAberta({ comeco: (e as CustomEvent<string>).detail ?? "" });
    };
    addEventListener(ABRIR, abre);
    return () => removeEventListener(ABRIR, abre);
  }, []);
  useEffect(() => {
    if (aberta && !janela.current?.open) janela.current?.showModal();
  }, [aberta]);
  useEffect(fechar, [pathname]);

  return (
    <>
      <button type="button" aria-haspopup="dialog" className="btn flutua fixed right-5 bottom-5 z-30 !min-h-12 !px-4 drop-shadow-lg max-md:right-3 max-md:bottom-3 md:!min-h-14 md:!px-5 focus-visible:outline-preto" onClick={() => setAberta({ comeco: "" })}>
        <Balao />
        <span className="max-md:sr-only">Ajuda</span>
      </button>
      <dialog ref={janela} aria-labelledby="ajuda-titulo" className="ajuda-janela" onClose={() => setAberta(null)} onClick={(e) => e.target === e.currentTarget && fechar()}>
        {aberta && (
          <div className="flex h-full flex-col bg-white">
            <div className="escuro flex items-center gap-3 px-5 py-4">
              <Marca className="h-7 w-auto" />
              <h2 id="ajuda-titulo" className="flex-1 text-xl">
                Ajuda
              </h2>
              <button type="button" className="-mr-2 grid h-11 w-11 place-items-center" aria-label="Fechar a ajuda" onClick={fechar}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <path d="M4 4l16 16M20 4 4 20" />
                </svg>
              </button>
            </div>
            <Assistente comeco={aberta.comeco} aoSair={fechar} className="flex-1" />
          </div>
        )}
      </dialog>
    </>
  );
}

/** Abre a ajuda na própria página. Onde não há janela (ou sem JavaScript), leva para /ajuda. */
export function BotaoAjuda({ children = "Tirar uma dúvida", pergunta = "", className = "btn btn-linha" }: { children?: ReactNode; pergunta?: string; className?: string }) {
  const abrir = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    // dispatchEvent devolve false quando a janela aceitou abrir.
    if (!dispatchEvent(new CustomEvent(ABRIR, { detail: pergunta, cancelable: true }))) e.preventDefault();
  };
  return (
    <Link to="/ajuda" className={className} onClick={abrir}>
      <Balao className="h-5 w-5" />
      {children}
    </Link>
  );
}
