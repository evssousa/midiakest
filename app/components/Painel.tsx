// Peças comuns ao painel da agência e à área do cliente: cabeçalho, conversa, histórico e campos.
import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Form, Link, NavLink, useFetcher, useRevalidator } from "react-router";
import { dataHora } from "~/lib/datas";
import { ETAPAS_PEDIDO, situacao, type Autor, type Evento, type Mensagem, type Nota } from "~/lib/pedidos";
import type { RespostaPronta } from "~/lib/respostas.server";
import { Anexos, CampoArquivos } from "./Arquivos";
import { aparelhoLigado } from "./Avisos";
import { Logo } from "./ui";

export function Sair({ sair, className = "ligacao py-2" }: { sair: string; className?: string }) {
  return (
    <Form
      method="post"
      action={sair}
      onSubmit={(e) => {
        const campo = e.currentTarget.elements.namedItem("aparelho") as HTMLInputElement;
        campo.value = aparelhoLigado(sair.startsWith("/admin") ? "agencia" : "cliente");
      }}
    >
      <input type="hidden" name="aparelho" />
      <button className={className}>Sair</button>
    </Form>
  );
}

/** `barra`: no celular o menu fica embaixo, e o cabeçalho mostra só a logo. `ativo`: quando um item está aberto, se não for só pelo endereço. */
export function CabecalhoPainel({ inicio, rotulo, menu, sair, barra, ativo, children }: { inicio: string; rotulo: string; menu: { to: string; l: string; n?: number }[]; sair: string; barra?: boolean; ativo?: (to: string) => boolean; children?: ReactNode }) {
  return (
    <header className="escuro print:hidden">
      <div className="caixa flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4">
        <Link to={inicio} aria-label={rotulo}>
          <Logo />
        </Link>
        <nav aria-label="Painel" className={`flex flex-wrap items-center gap-x-4 sm:gap-x-5 ${barra ? "max-md:hidden" : ""}`}>
          {menu.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === inicio} className={({ isActive }) => `inline-flex items-center gap-2 py-2 font-semibold decoration-verde decoration-[3px] underline-offset-8 hover:underline ${(ativo ? ativo(m.to) : isActive) ? "underline" : ""}`}>
              {m.l}
              {Boolean(m.n) && <Novas n={m.n!} />}
            </NavLink>
          ))}
          {children}
          <Sair sair={sair} />
        </nav>
      </div>
    </header>
  );
}

/** Contador de itens não lidos. */
export const Novas = ({ n, rotulo = "novos" }: { n: number; rotulo?: string }) => (
  <span className="inline-block min-w-6 bg-verde px-1.5 text-center text-[0.9rem] leading-6 font-semibold text-preto no-underline">
    {n}
    <span className="sr-only"> {rotulo}</span>
  </span>
);

/** As seis etapas do pedido, com o corte da logo. */
export function Andamento({ status }: { status: string }) {
  const atual = situacao(status).etapa;
  if (atual < 0) return null;
  return (
    <>
    {atual < ETAPAS_PEDIDO.length && (
      <p className="mb-2.5 text-[0.95rem] sm:hidden" aria-hidden="true">
        Etapa {atual + 1} de {ETAPAS_PEDIDO.length}: <strong>{ETAPAS_PEDIDO[atual]}</strong>
      </p>
    )}
    <ol className="grid grid-cols-6 gap-1.5 sm:gap-2.5" aria-label="Etapas do pedido">
      {ETAPAS_PEDIDO.map((e, i) => (
        <li key={e} aria-current={i === atual ? "step" : undefined} className={i <= atual ? "" : "text-nevoa"}>
          <span className={`block h-3 -skew-x-[14deg] ${i < atual ? "bg-verde" : i === atual ? "bg-white" : "bg-[#3a453e]"}`} />
          <span className={`mt-2 block text-[0.95rem] max-sm:sr-only ${i === atual ? "font-semibold" : ""}`}>{e}</span>
        </li>
      ))}
    </ol>
    </>
  );
}

export function Historico({ eventos, criadoEm, briefing = true, nome = (s) => situacao(s).l }: { eventos: Evento[]; criadoEm: string; briefing?: boolean; nome?: (status: string) => string }) {
  return (
    <ol className="grid gap-5 border-l-4 border-verde pl-5">
      {eventos.map((e) => (
        <li key={e.id}>
          <p className="font-semibold">{nome(e.status)}</p>
          <time dateTime={e.criadoEm} className="text-[0.95rem] text-cinza">
            {dataHora(e.criadoEm)}
          </time>
          {e.texto && <p className="mt-1 break-words whitespace-pre-line">{e.texto}</p>}
        </li>
      ))}
      {briefing && (
        <li>
          <p className="font-semibold">Pedido enviado</p>
          <time dateTime={criadoEm} className="text-[0.95rem] text-cinza">
            {dataHora(criadoEm)}
          </time>
        </li>
      )}
    </ol>
  );
}

/** Busca novidades a cada 30 s enquanto a aba está visível. */
function useNovidades() {
  const { revalidate, state } = useRevalidator();
  const livre = useRef(true);
  livre.current = state === "idle";
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && livre.current && void revalidate(), 30_000);
    return () => clearInterval(t);
  }, [revalidate]);
}

interface ConversaProps {
  mensagens: Mensagem[];
  eu: Autor;
  /** Como o outro lado aparece. */
  outro: string;
  vazio: string;
  rotulo?: string;
  /** Nome de quem está no painel: separa as respostas dela das do resto da equipe. */
  meuNome?: string;
  /** Só leitura, sem o campo de escrever. */
  leitura?: boolean;
  /** Mostra o botão de anexar arquivos. */
  anexos?: boolean;
  /** Textos da equipe, já com os dados desta conversa. */
  respostas?: RespostaPronta[];
  /** Anotações internas, no meio da conversa pela data. Só no painel da agência. */
  notas?: Nota[];
}
function autorDe(m: Mensagem, eu: Autor, meuNome: string, outro: string) {
  if (m.autor === eu) return m.por === meuNome ? "Você" : m.por || "Conta principal";
  return m.por ? `${m.por}, ${outro}` : outro;
}
export function Conversa({ mensagens, eu, outro, vazio, rotulo = "Escrever recado", meuNome = "", leitura, anexos, respostas = [], notas = [] }: ConversaProps) {
  useNovidades();
  const f = useFetcher<{ erro?: string | null }>();
  const form = useRef<HTMLFormElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const [enviados, setEnviados] = useState(0);
  const itens = [...mensagens.map((m) => ({ m, n: null, em: m.criadoEm })), ...notas.map((n) => ({ m: null, n, em: n.criadoEm }))].sort((a, b) => a.em.localeCompare(b.em));
  const ocupado = f.state !== "idle";
  const erro = f.state === "idle" ? f.data?.erro : null;
  useEffect(() => {
    if (f.state !== "idle" || !f.data || f.data.erro) return;
    form.current?.reset();
    setEnviados((n) => n + 1);
  }, [f.state, f.data]);
  return (
    <div>
      {itens.length === 0 ? (
        <p className="text-cinza">{vazio}</p>
      ) : (
        <ul className="grid gap-3" aria-label="Mensagens">
          {itens.map(({ m, n }) => n ? (
            <li key={`n${n.id}`} className="max-w-[38rem] justify-self-center border-2 border-dashed border-preto p-4">
              <p className="text-[0.95rem] text-cinza">
                <span className="font-semibold text-preto">Nota interna de {n.por}</span>, {dataHora(n.criadoEm)}. O cliente não vê.
              </p>
              <p className="mt-1 break-words whitespace-pre-line">{n.texto}</p>
            </li>
          ) : (
            <li key={m.id} className={`max-w-[38rem] p-4 ${m.autor === eu ? "justify-self-end bg-menta" : "justify-self-start border-2 border-linha"}`}>
              <p className="text-[0.95rem] text-cinza">
                <span className="font-semibold text-preto">{autorDe(m, eu, meuNome, outro)}</span>, {dataHora(m.criadoEm)}
              </p>
              {m.texto && <p className="mt-1 break-words whitespace-pre-line">{m.texto}</p>}
              <Anexos arquivos={m.arquivos} />
            </li>
          ))}
        </ul>
      )}
      {!leitura && <f.Form ref={form} method="post" encType={anexos ? "multipart/form-data" : undefined} className="mt-6 grid gap-3">
        <input type="hidden" name="acao" value="escrever" />
        {respostas.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <select
              aria-label="Usar uma resposta pronta"
              value=""
              className="entrada !min-h-11 !w-auto max-w-full !py-1.5"
              onChange={(e) => {
                const r = respostas.find((x) => String(x.id) === e.target.value);
                if (!r || !campo.current) return;
                campo.current.value = [campo.current.value.trim(), r.texto].filter(Boolean).join("\n\n");
                campo.current.focus();
              }}
            >
              <option value="">Usar uma resposta pronta</option>
              {respostas.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.titulo}
                </option>
              ))}
            </select>
            <Link to="/admin/respostas" className="py-2 text-[0.95rem] underline underline-offset-4">
              Editar as respostas
            </Link>
          </div>
        )}
        <label>
          <span className="mb-2 block font-semibold">{rotulo}</span>
          <textarea ref={campo} name="texto" required={!anexos} maxLength={4000} rows={3} className="entrada" aria-describedby={erro ? "erro-recado" : undefined} />
        </label>
        {anexos && <CampoArquivos versao={enviados} />}
        {erro && (
          <p id="erro-recado" role="alert" className="font-semibold text-erro">
            {erro}
          </p>
        )}
        <button className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
          {ocupado ? "Enviando..." : "Enviar"}
        </button>
      </f.Form>}
    </div>
  );
}

export function Campo({ rotulo, ajuda, className = "", ...p }: { rotulo: string; ajuda?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [ver, setVer] = useState(false);
  const senha = p.type === "password";
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block font-semibold">
        {rotulo}
      </label>
      <div className="relative">
        <input className={`entrada ${senha ? "!pr-28" : ""}`} aria-describedby={ajuda ? `${id}-ajuda` : undefined} {...p} id={id} type={senha && ver ? "text" : p.type} />
        {senha && (
          <button type="button" aria-label={ver ? "Esconder a senha" : "Mostrar a senha"} className="absolute inset-y-0 right-0 px-4 text-[0.95rem] font-semibold underline underline-offset-4" onClick={() => setVer(!ver)}>
            {ver ? "Esconder" : "Mostrar"}
          </button>
        )}
      </div>
      {ajuda && (
        <span id={`${id}-ajuda`} className="mt-1.5 block text-[0.95rem] opacity-75">
          {ajuda}
        </span>
      )}
    </div>
  );
}

/** Aviso de resultado de um formulário. Se nascer fora da tela, a página vai até ele. */
export function Aviso({ erro, ok, escuro }: { erro?: string | null; ok?: string | false | null; escuro?: boolean }) {
  const p = useRef<HTMLParagraphElement>(null);
  const texto = erro || ok || "";
  useEffect(() => {
    const r = texto ? p.current?.getBoundingClientRect() : null;
    // 80 px: a altura da barra fixa do celular.
    if (r && (r.top < 0 || r.bottom > innerHeight - 80) && !p.current!.closest(".sticky")) p.current!.scrollIntoView({ block: "center" });
  }, [texto]);
  return (
    <p ref={p} role={erro ? "alert" : "status"} className={`font-semibold empty:hidden ${erro ? (escuro ? "text-[#ffb4ab]" : "text-erro") : escuro ? "text-verde" : "text-verde-escuro"}`}>
      {texto}
    </p>
  );
}

/** Depois de um envio com erro, leva ao primeiro campo marcado. */
export function useIrAoErro(retorno: unknown) {
  useEffect(() => {
    const campo = retorno ? document.querySelector<HTMLElement>('[aria-invalid="true"]') : null;
    campo?.focus();
    // No meio da tela, longe da barra de salvar que fica embaixo.
    campo?.scrollIntoView({ block: "center" });
  }, [retorno]);
}

/** Link de voltar, no topo das telas. */
export const Voltar = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="ligacao -my-2.5 inline-block py-2.5 print:hidden">
    {children}
  </Link>
);

/** Tela de acesso: um bloco estreito sobre o fundo preto. */
export function TelaAcesso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="escuro grid min-h-svh place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <Link to="/" aria-label="Mídia Kest, página inicial">
          <Logo entra />
        </Link>
        <h1 className="mt-12 text-[clamp(2.2rem,5vw,3rem)]">{titulo}</h1>
        <div className="mt-6 grid gap-6">{children}</div>
      </div>
    </div>
  );
}
