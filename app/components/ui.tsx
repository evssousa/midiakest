import type { ReactNode } from "react";
import { Link } from "react-router";
import { TIPO_LABEL, whatsappUrl, type Projeto } from "~/lib/site";

/** Logo: polígonos medidos na arte original (duas metades com o raio no encontro). */
export const MARCA_A = "168,94 237,94 146,216 246,216 217,349 222,277 10,277";
export const MARCA_B = "273,8 268,80 481,80 322,266 251,266 345,139 245,139";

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
        <span className="block text-[1.3rem] font-extrabold tracking-tight [font-stretch:116%]">Mídia Kest</span>
        <span className="mt-1 block text-[0.78rem] font-medium opacity-80">Agência de Sistemas Web</span>
      </span>
    </span>
  );
}

export const IconeWhats = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
    <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.16-1.5A9.93 9.93 0 1 0 12.04 2Zm0 1.8a8.13 8.13 0 1 1-4.3 15.02l-.3-.19-2.95.86.88-2.86-.2-.31A8.12 8.12 0 0 1 12.04 3.8ZM8.6 7.4c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.23.9 2.43 1.03 2.6.12.16 1.75 2.8 4.32 3.81 2.13.84 2.57.67 3.03.63.46-.04 1.5-.61 1.7-1.2.21-.6.21-1.1.15-1.2-.06-.11-.23-.17-.48-.3-.25-.12-1.5-.74-1.72-.82-.23-.08-.4-.13-.57.13-.17.25-.65.82-.8.99-.15.17-.3.19-.55.06-.25-.12-1.06-.39-2.02-1.25a7.6 7.6 0 0 1-1.4-1.74c-.15-.25-.02-.39.11-.51.11-.11.25-.3.38-.44.12-.15.16-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.56-1.38-.78-1.88-.2-.5-.41-.43-.56-.43H8.6Z" />
  </svg>
);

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

export function BotaoWhats({ children = "Conversar no WhatsApp", texto, className = "btn btn-linha" }: { children?: ReactNode; texto?: string; className?: string }) {
  return (
    <a href={whatsappUrl(texto)} target="_blank" rel="noreferrer" className={className}>
      <IconeWhats />
      {children}
    </a>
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
      <p className="mt-1 font-semibold text-verde-escuro">
        {TIPO_LABEL[p.tipo]}, {p.origem === "cliente" ? "para cliente" : "projeto próprio"}
      </p>
      <p className="mt-2 max-w-[32rem] text-cinza">{p.texto}</p>
    </article>
  );
}

/** Fecho das páginas: "você traz o negócio, a gente traz o código" com as metades da logo se encontrando. */
export function Fecho({ para = "/briefing" }: { para?: string }) {
  return (
    <section className="fecho escuro faixa">
      <div className="caixa grid justify-items-center gap-8 text-center">
        <Marca className="h-auto w-[min(70vw,26rem)]" />
        <h2 className="t2 max-w-[20ch]">Você traz o negócio. A gente traz o código.</h2>
        <p className="lide text-nevoa">O briefing leva alguns minutos e fica salvo no seu navegador se você precisar parar no meio.</p>
        <div className="flex flex-wrap justify-center gap-5">
          <Link to={para} className="btn">
            Preencher o briefing
          </Link>
          <BotaoWhats />
        </div>
      </div>
    </section>
  );
}

export function Topo({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <header className="escuro relative overflow-clip">
      <span aria-hidden="true" className="hero-plano !left-[88%] max-lg:hidden" />
      <div className="caixa relative py-[clamp(3rem,7vw,6rem)]">
        <h1 className="t1 max-w-[18ch]">{titulo}</h1>
        {children && <div className="lide mt-6 text-nevoa">{children}</div>}
      </div>
    </header>
  );
}
