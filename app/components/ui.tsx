import type { ReactNode } from "react";
import { MARCA_A, MARCA_B } from "~/lib/marca";
import { TIPO_LABEL, type Projeto } from "~/lib/site";
import { BotaoAjuda } from "./Assistente";
import { Link } from "./Elo";
import { Titulo } from "./Movimento";

export function Marca({ className = "", entra = false }: { className?: string; entra?: boolean }) {
  return (
    <svg viewBox="6 4 480 350" aria-hidden="true" className={`${className} ${entra ? "marca-entra" : ""}`}>
      <polygon className="marca-a" points={MARCA_A} />
      <polygon className="marca-b" points={MARCA_B} />
    </svg>
  );
}

export function Logo({ entra = false }: { entra?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <Marca className="h-10 w-auto shrink-0" entra={entra} />
      <span className="leading-none">
        <span className="block text-[1.5rem] font-semibold tracking-[-0.045em]">Mídia Kest</span>
        <span className="mt-1 block text-[0.82rem] opacity-80">Agência de Sistemas Web</span>
      </span>
    </span>
  );
}

export const Check = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-[0.3em] h-4 w-4 shrink-0">
    <path d="M1 10 6 4l3 5 7-8 3 3L9 18Z" className="fill-verde" />
  </svg>
);

export function Lista({ itens }: { itens: string[] }) {
  return (
    <ul className="grid gap-3">
      {itens.map((i) => (
        <li key={i} className="flex gap-3">
          <Check />
          {i}
        </li>
      ))}
    </ul>
  );
}

export function Duvidas({ itens }: { itens: { q: string; a: string }[] }) {
  return (
    <div>
      {itens.map((d) => (
        <details key={d.q} className="duvida">
          <summary>{d.q}</summary>
          <p className="max-w-[42rem] pb-6 text-cinza">{d.a}</p>
        </details>
      ))}
    </div>
  );
}

export function CardProjeto({ p, sizes = "(min-width: 56rem) 36rem, 92vw" }: { p: Projeto; sizes?: string }) {
  const corpo = (
    <>
      <span className="projeto-barra" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="tela">
        <img src={`/portfolio/${p.id}.webp`} width={1000} height={p.h} sizes={sizes} loading="lazy" decoding="async" alt={`Página inicial do projeto ${p.nome}`} />
      </span>
    </>
  );
  return (
    <article className="projeto">
      {p.url ? (
        <a href={p.url} target="_blank" rel="noreferrer" className="block" aria-label={`Abrir o site ${p.nome} em outra aba`}>
          {corpo}
        </a>
      ) : (
        corpo
      )}
      <h3 className="t3 mt-5">{p.nome}</h3>
      <p className="projeto-tipo mt-1.5 font-medium text-verde-escuro">
        {TIPO_LABEL[p.tipo]}, {p.origem === "cliente" ? "para cliente" : "projeto próprio"}
      </p>
      <p className="projeto-texto mt-1.5 max-w-[32rem] text-cinza">{p.texto}</p>
    </article>
  );
}

/** Fecho das páginas: "você traz o negócio, a gente traz o código" com as metades da logo se encontrando. */
export function Fecho({ para = "/briefing" }: { para?: string }) {
  return (
    <section className="fecho escuro faixa">
      <div className="caixa grid justify-items-center gap-8 text-center">
        <Marca className="h-auto w-[min(64vw,48svh,28rem)]" />
        <Titulo className="t1 max-w-[21ch]">{"Você traz o negócio. A\u00a0gente traz o código."}</Titulo>
        <p className="lide text-nevoa">O briefing leva alguns minutos e fica salvo no seu navegador se você precisar parar no meio.</p>
        <div className="flex flex-wrap justify-center gap-5">
          <Link to={para} className="btn">
            Preencher o briefing
          </Link>
          <BotaoAjuda />
        </div>
      </div>
    </section>
  );
}

export function Topo({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <header className="escuro relative overflow-clip">
      <span aria-hidden="true" className="hero-plano !left-[88%] max-lg:hidden" />
      <div className="caixa relative py-[clamp(4rem,10vw,9rem)]">
        <Titulo as="h1" ja className="t1 max-w-[13ch]">
          {titulo}
        </Titulo>
        {children && <div className="lide mt-6 text-nevoa">{children}</div>}
      </div>
    </header>
  );
}
