// Cabeçalho, rodapé e botão flutuante do WhatsApp.
import { useEffect, useRef, useState } from "react";
import { useLocation, useRouteLoaderData } from "react-router";
import type { loader as raiz } from "~/root";
import { useCena } from "~/lib/movimento";
import { SERVICOS, SITE, TIPO_LABEL, whatsappUrl } from "~/lib/site";
import { Link, NavLink } from "./Elo";
import { IconeWhats, Logo } from "./ui";

const MENU = [
  { to: "/servicos", l: "Serviços" },
  { to: "/portfolio", l: "Portfólio" },
  { to: "/planos", l: "Planos" },
  { to: "/contato", l: "Contato" },
];

/** Verdadeiro quando a simulação de preço está ligada no painel. */
export const useSimulador = () => useRouteLoaderData<typeof raiz>("root")?.simulador ?? false;
const AREA = { to: "/cliente", l: "Área do cliente" };
const SIMULAR = { to: "/simular", l: "Simular preço" };

export function Cabecalho() {
  const simulador = useSimulador();
  const { pathname } = useLocation();
  const [aberto, setAberto] = useState(false);
  useEffect(() => setAberto(false), [pathname]);
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto]);

  // Some ao descer, volta ao subir; na abertura da página inicial fica transparente sobre a cena.
  const cab = useRef<HTMLElement>(null);
  useEffect(() => {
    let y = scrollY;
    const rola = () => {
      const el = cab.current;
      if (!el) return;
      const agora = scrollY;
      if (Math.abs(agora - y) > 6 || agora < 10) {
        el.toggleAttribute("data-some", agora > y && agora > 160 && !el.contains(document.activeElement));
        y = agora;
      }
      el.toggleAttribute("data-fim", agora + innerHeight > document.documentElement.scrollHeight - 160);
      el.toggleAttribute("data-solto", pathname === "/" && agora < innerHeight * 0.6);
    };
    rola();
    addEventListener("scroll", rola, { passive: true });
    return () => removeEventListener("scroll", rola);
  }, [pathname]);

  const links = [...MENU.slice(0, 3), ...(simulador ? [SIMULAR] : []), MENU[3], AREA].map((m) => (
    <NavLink
      key={m.to}
      to={m.to}
      className={({ isActive }) =>
        `py-2 font-medium decoration-verde decoration-[3px] underline-offset-8 hover:underline max-lg:text-4xl max-lg:tracking-[-0.045em] ${isActive ? "underline" : ""}`
      }
    >
      {m.l}
    </NavLink>
  ));
  return (
    <header ref={cab} data-solto={pathname === "/" || undefined} onFocus={(e) => e.currentTarget.removeAttribute("data-some")} className={`cab escuro sticky top-0 z-40 ${aberto ? "!bg-preto" : ""}`}>
      <div className="caixa flex h-20 items-center justify-between gap-6">
        <Link to="/" aria-label="Mídia Kest, página inicial">
          <Logo entra />
        </Link>
        <nav aria-label="Principal" className="flex items-center gap-x-7 max-lg:hidden">
          {links}
          {pathname !== "/briefing" && (
            <Link to="/briefing" className="btn btn-p">
              Fazer briefing
            </Link>
          )}
        </nav>
        <button type="button" className="grid h-11 w-11 place-items-center lg:hidden" aria-expanded={aberto} aria-controls="menu-celular" aria-label={aberto ? "Fechar menu" : "Abrir menu"} onClick={() => setAberto(!aberto)}>
          <svg viewBox="0 0 24 24" className="h-7 w-7" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            {aberto ? <path d="M4 4l16 16M20 4 4 20" /> : <path d="M6 6h17M3 12h17M0 18h17" />}
          </svg>
        </button>
      </div>
      {aberto && (
        <nav id="menu-celular" aria-label="Menu" className="caixa etapa grid gap-3 pt-2 pb-8 lg:hidden">
          {links}
          <Link to="/briefing" className="btn mt-3">
            Fazer briefing
          </Link>
        </nav>
      )}
    </header>
  );
}

export function Rodape() {
  const { ref } = useCena<HTMLDivElement>("chega");
  const simulador = useSimulador();
  return (
    <footer className="escuro border-t border-grafite">
      <div className="caixa grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
        <div>
          <Logo />
          <p className="mt-5 max-w-[24rem] text-nevoa">Sites, lojas e sistemas web desenvolvidos em {SITE.cidade}, para todo o Brasil.</p>
        </div>
        <nav aria-label="Serviços">
          <h2 className="text-lg">Serviços</h2>
          <ul className="mt-4 grid gap-1 text-nevoa">
            {SERVICOS.map((s) => (
              <li key={s.slug}>
                <Link to={`/servicos/${s.slug}`} className="inline-block py-1 hover:text-white hover:underline">
                  {TIPO_LABEL[s.tipo]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Agência">
          <h2 className="text-lg">Agência</h2>
          <ul className="mt-4 grid gap-1 text-nevoa">
            {[...MENU.slice(1), ...(simulador ? [SIMULAR] : []), { to: "/briefing", l: "Briefing" }, AREA, { to: "/termos", l: "Termos de serviço" }, { to: "/privacidade", l: "Privacidade" }].map((m) => (
              <li key={m.to}>
                <Link to={m.to} className="inline-block py-1 hover:text-white hover:underline">
                  {m.l}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="text-lg">Fale com a gente</h2>
          <ul className="mt-4 grid gap-1 text-nevoa">
            <li>
              <a href={whatsappUrl()} target="_blank" rel="noreferrer" className="inline-block py-1 hover:text-white hover:underline">
                WhatsApp {SITE.whatsappLabel}
              </a>
            </li>
            <li>
              <a href={`mailto:${SITE.email}`} className="inline-block py-1 hover:text-white hover:underline">
                {SITE.email}
              </a>
            </li>
            {SITE.instagram && (
              <li>
                <a href={`https://instagram.com/${SITE.instagram}`} target="_blank" rel="noreferrer" className="inline-block py-1 hover:text-white hover:underline">
                  Instagram @{SITE.instagram}
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>
      <p className="caixa border-t border-grafite py-6 text-[0.95rem] text-nevoa">© {new Date().getFullYear()} Mídia Kest. Todos os direitos reservados.</p>
      <div ref={ref} className="assina" aria-hidden="true">
        <span>Mídia Kest</span>
      </div>
    </footer>
  );
}

export function WhatsFlutuante() {
  return (
    <a href={whatsappUrl()} target="_blank" rel="noreferrer" aria-label="Conversar no WhatsApp" className="btn whats fixed right-5 bottom-5 z-30 !min-h-12 !px-4 drop-shadow-lg max-md:right-3 max-md:bottom-3 md:!min-h-14 md:!px-5 focus-visible:outline-preto">
      <IconeWhats className="h-6 w-6 md:h-7 md:w-7" />
    </a>
  );
}
