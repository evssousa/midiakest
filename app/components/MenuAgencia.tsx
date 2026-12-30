// Menu do painel da agência: coluna escura no computador, barra embaixo no celular.
import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { GRUPOS, type Grupo } from "~/lib/acessos";
import { Novas, Sair } from "./Painel";
import { Logo } from "./ui";

export interface ItemAgencia {
  to: string;
  l: string;
  grupo: Grupo;
  n?: number;
}
const ICONES: Record<string, ReactNode> = {
  "/admin": <path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20" />,
  "/admin/pedidos": <path d="M5 4h14v16H5zM8.5 8.5h7M8.5 12h7M8.5 15.5h4" />,
  "/admin/chamados": <path d="M4 5h16v11h-8l-4.5 4v-4H4zM8 9.2h8M8 12.2h5" />,
  "/admin/financeiro": <path d="M3 6h18v12H3zM3 10h18M6.5 14.5h4" />,
  "/admin/clientes": <path d="M9 11.5A3.75 3.75 0 1 0 9 4a3.75 3.75 0 0 0 0 7.5ZM2.5 20c.6-3.8 3-5.5 6.5-5.5s5.9 1.7 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.3M18.5 14.9c1.7.9 2.7 2.6 3 5.1" />,
  "/admin/sites": <path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17" />,
  "/admin/redes": <path d="M4 4h16v16H4zM4 16l5-5 4 4 2.5-2.5L20 17M15 8.5h.01" />,
  "/admin/precos": <path d="M4 4h8l8.5 8.5-8 8L4 12zM8.2 8.2h.01" />,
  "/admin/assistente": <path d="M4 8h16v11H4zM12 8V4M9 12.5v2M15 12.5v2" />,
  "/admin/ajustes": <path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" />,
  "/admin/equipe": <path d="M4 5h16v14H4zM9 12.2a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6.5 16c.3-1.6 1.2-2.3 2.5-2.3s2.2.7 2.5 2.3M14.5 9.5h3M14.5 13h3" />,
  "/admin/conta": <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20c.8-3.8 3.7-5.5 7.5-5.5s6.7 1.7 7.5 5.5" />,
};
const Icone = ({ to }: { to: string }) => (
  <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 fill-none stroke-current stroke-2" aria-hidden="true">
    {ICONES[to]}
  </svg>
);

interface Props {
  menu: ItemAgencia[];
  ativo: (to: string) => boolean;
}
/** Os itens de cada grupo. Serve à coluna do computador e à tela "Mais" do celular. */
function Itens({ menu, ativo, grade }: Props & { grade?: boolean }) {
  return GRUPOS.map((g) => {
    const itens = menu.filter((m) => m.grupo === g);
    return itens.length ? (
      <section key={g}>
        <h2 className="mb-1.5 text-[0.95rem] font-normal tracking-normal text-nevoa">{g}</h2>
        <ul className={grade ? "grid grid-cols-2 gap-2.5" : "grid"}>
          {itens.map((m) => {
            const sim = ativo(m.to);
            return (
              <li key={m.to}>
                <Link
                  to={m.to}
                  aria-current={sim ? "page" : undefined}
                  className={`relative flex items-center gap-3 font-semibold ${grade ? `min-h-16 border-2 px-3.5 ${sim ? "border-verde text-verde" : "border-[#3a453e]"}` : `min-h-11 ${sim ? "text-verde" : "hover:text-verde"}`}`}
                >
                  {sim && !grade && <span className="absolute inset-y-1.5 -left-4 w-1.5 -skew-x-[14deg] bg-verde" />}
                  <Icone to={m.to} />
                  {m.l}
                  {Boolean(m.n) && <Novas n={m.n!} />}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    ) : null;
  });
}
const Fim = () => (
  <div className="grid justify-items-start border-t border-[#3a453e] pt-3 font-semibold">
    <Link to="/" className="inline-flex min-h-11 items-center hover:text-verde">
      Ver o site
    </Link>
    <Sair sair="/admin/sair" className="min-h-11 hover:text-verde" />
  </div>
);

export function ColunaAgencia(p: Props) {
  return (
    <div className="escuro max-lg:hidden print:hidden">
      <div className="sticky top-0 flex h-svh flex-col gap-7 overflow-y-auto px-7 py-6">
        <Link to="/admin" aria-label="Painel, página inicial">
          <Logo />
        </Link>
        <nav aria-label="Painel" className="grid content-start gap-6">
          <Itens {...p} />
        </nav>
        <div className="mt-auto">
          <Fim />
        </div>
      </div>
    </div>
  );
}

// Os que ficam sempre à mão no celular. Quem não tem acesso a eles recebe os primeiros do próprio menu.
const PREFERIDOS = ["/admin", "/admin/pedidos", "/admin/financeiro"];
export function BarraAgencia({ menu, ativo }: Props) {
  const janela = useRef<HTMLDialogElement>(null);
  const { pathname } = useLocation();
  useEffect(() => janela.current?.close(), [pathname]);
  if (!menu.length) return null;
  const barra = [...menu].sort((a, b) => Number(PREFERIDOS.includes(b.to)) - Number(PREFERIDOS.includes(a.to))).slice(0, 3);
  const resto = menu.filter((m) => !barra.includes(m));
  const noMais = resto.reduce((t, m) => t + (m.n ?? 0), 0);
  const aqui = resto.some((m) => ativo(m.to));
  const estilo = (sim: boolean) => `relative grid min-h-17 w-full content-center justify-items-center gap-1 text-[0.9rem] leading-none font-semibold ${sim ? "text-verde" : "text-white"}`;
  const Marca = () => <span className="absolute top-0 h-1.5 w-12 -skew-x-[14deg] bg-verde" />;
  const Conta = ({ n }: { n: number }) => (
    <span className="absolute top-1.5 left-1/2 ml-3.5">
      <Novas n={n} />
    </span>
  );
  return (
    <>
      <nav aria-label="Menu" className="escuro fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        <ul className="grid auto-cols-fr grid-flow-col">
          {barra.map((m) => (
            <li key={m.to}>
              <Link to={m.to} aria-current={ativo(m.to) ? "page" : undefined} className={estilo(ativo(m.to))}>
                {ativo(m.to) && <Marca />}
                <Icone to={m.to} />
                {m.l}
                {Boolean(m.n) && <Conta n={m.n!} />}
              </Link>
            </li>
          ))}
          <li>
            <button type="button" className={estilo(aqui)} onClick={() => janela.current?.showModal()}>
              {aqui && <Marca />}
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current stroke-2" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
              Mais
              {noMais > 0 && <Conta n={noMais} />}
            </button>
          </li>
        </ul>
      </nav>
      <dialog ref={janela} aria-label="Mais telas" className="escuro m-0 mt-auto max-h-[92svh] w-full max-w-none p-6 backdrop:bg-preto/70 lg:hidden" onClick={(e) => e.target === e.currentTarget && janela.current!.close()}>
        <div className="grid gap-6">
          <button type="button" className="btn justify-self-end" onClick={() => janela.current?.close()}>
            Fechar
          </button>
          <Itens menu={resto} ativo={ativo} grade />
          <Fim />
        </div>
      </dialog>
    </>
  );
}
