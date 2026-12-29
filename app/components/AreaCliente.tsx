// Peças só da área do cliente: barra do celular, pergunta de confirmação e os botões do pedido.
import { useRef, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { Form, Link, useLocation } from "react-router";
import { Novas } from "./Painel";

export interface ItemMenu {
  to: string;
  l: string;
  n?: number;
}
/** Os pedidos fazem parte do Início. */
export const aberto = (to: string, caminho: string) => (to === "/cliente" ? caminho === to || caminho.startsWith("/cliente/pedido") : caminho.startsWith(to));

const ICONES: Record<string, ReactNode> = {
  "/cliente": <path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20" />,
  "/cliente/financeiro": <path d="M3 6h18v12H3zM3 10h18M6.5 14.5h4" />,
  "/cliente/ajuda": <path d="M4 5h16v11h-8l-4.5 4v-4H4zM8 9.2h8M8 12.2h5" />,
  "/cliente/conta": <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20c.8-3.8 3.7-5.5 7.5-5.5s6.7 1.7 7.5 5.5" />,
};
/** Menu fixo embaixo, no celular. No computador o menu fica no cabeçalho. */
export function BarraCliente({ menu }: { menu: ItemMenu[] }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Menu" className="escuro fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
      <ul className="grid grid-cols-4">
        {menu.map((m) => {
          const sim = aberto(m.to, pathname);
          return (
            <li key={m.to}>
              <Link to={m.to} aria-current={sim ? "page" : undefined} className={`relative grid min-h-17 content-center justify-items-center gap-1 text-[0.9rem] leading-none font-semibold ${sim ? "text-verde" : "text-white"}`}>
                {sim && <span className="absolute top-0 h-1.5 w-12 -skew-x-[14deg] bg-verde" />}
                <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current stroke-2" aria-hidden="true">
                  {ICONES[m.to]}
                </svg>
                {m.l}
                {Boolean(m.n) && (
                  <span className="absolute top-1.5 left-1/2 ml-2">
                    <Novas n={m.n!} rotulo={m.to === "/cliente/financeiro" ? "para pagar" : "novos"} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

interface Pergunta {
  titulo: string;
  texto: string;
  sim: string;
}
/** Formulário que pergunta antes de enviar, em uma janela do próprio site. */
export function FormPergunta({ pergunta, children, ...p }: { pergunta: Pergunta } & Omit<ComponentProps<typeof Form>, "onSubmit" | "ref">) {
  const form = useRef<HTMLFormElement>(null);
  const janela = useRef<HTMLDialogElement>(null);
  const botao = useRef<HTMLElement | null>(null);
  const confirmado = useRef(false);
  const perguntar = (e: FormEvent<HTMLFormElement>) => {
    if (confirmado.current) {
      confirmado.current = false;
      return;
    }
    e.preventDefault();
    botao.current = (e.nativeEvent as SubmitEvent).submitter;
    janela.current?.showModal();
  };
  return (
    <>
      <Form {...p} ref={form} onSubmit={perguntar}>
        {children}
      </Form>
      <dialog ref={janela} aria-label={pergunta.titulo} className="m-auto w-[min(30rem,calc(100%-2.5rem))] bg-white p-[clamp(1.5rem,5vw,2.5rem)] text-preto backdrop:bg-preto/70">
        <h2 className="t3">{pergunta.titulo}</h2>
        <p className="mt-3">{pergunta.texto}</p>
        <div className="mt-7 grid gap-3 px-1">
          <button
            type="button"
            className="btn btn-preto"
            onClick={() => {
              janela.current?.close();
              confirmado.current = true;
              form.current?.requestSubmit(botao.current);
            }}
          >
            {pergunta.sim}
          </button>
          <button type="button" className="btn btn-linha" onClick={() => janela.current?.close()}>
            Voltar
          </button>
        </div>
      </dialog>
    </>
  );
}

export interface Parte {
  to: string;
  l: string;
  d: string;
  /** Pede atenção: fica verde. */
  destaque?: boolean;
  fora?: boolean;
}
/** Os assuntos do pedido, cada um na sua tela. */
export function Partes({ itens, largo }: { itens: Parte[]; largo: boolean }) {
  return (
    <ul className={`grid gap-3 ${largo ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:max-lg:grid-cols-2"}`}>
      {itens.map((i) => {
        const estilo = `block h-full border-2 border-preto px-5 py-4 ${i.destaque ? "bg-verde" : "hover:bg-menta"}`;
        const dentro = (
          <>
            <span className="block text-xl font-semibold tracking-[-0.02em]">{i.l}</span>
            <span className={`mt-0.5 block ${i.destaque ? "font-semibold" : "text-cinza"}`}>{i.d}</span>
          </>
        );
        return (
          <li key={i.to}>
            {i.fora ? (
              <a href={i.to} target="_blank" rel="noreferrer" className={estilo}>
                {dentro}
              </a>
            ) : (
              <Link to={i.to} className={estilo}>
                {dentro}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
