import { useState } from "react";
import { Link } from "~/components/Elo";
import { CardProjeto, Fecho, Topo } from "~/components/ui";
import { seo } from "~/lib/seo";
import { PROJETOS, TIPO_LABEL, type PreviewKind } from "~/lib/site";

export const meta = () =>
  seo({ title: "Portfólio", path: "/portfolio", description: "Lojas virtuais, portais, sites e sistemas desenvolvidos por quem faz a Mídia Kest: projetos próprios no ar e trabalhos para clientes." });

const FILTROS = [...new Set(PROJETOS.map((p) => p.tipo))];

export default function Portfolio() {
  const [filtro, setFiltro] = useState<PreviewKind | null>(null);
  const lista = PROJETOS.filter((p) => !filtro || p.tipo === filtro);
  return (
    <>
      <Topo titulo="Portfólio">No computador, passe o mouse em uma tela para ver a página inteira. Os trabalhos para clientes mostram o site como foi entregue e podem ter mudado desde então. Quer um ponto de partida para o seu? Veja os <Link to="/modelos" className="ligacao">modelos</Link>.</Topo>
      <div className="caixa faixa">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
          {[null, ...FILTROS].map((f) => (
            <button
              key={f ?? "todos"}
              type="button"
              aria-pressed={filtro === f}
              onClick={() => setFiltro(f)}
              className="min-h-11 border-2 border-preto px-4 font-semibold hover:bg-menta aria-pressed:bg-preto aria-pressed:text-white"
            >
              {f ? TIPO_LABEL[f] : "Todos"}
            </button>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          {lista.length} {lista.length === 1 ? "projeto" : "projetos"}
        </p>
        <div className="mt-12 grid gap-x-10 gap-y-16 md:grid-cols-2">
          {lista.map((p) => (
            <CardProjeto key={p.id} p={p} />
          ))}
        </div>
      </div>
      <Fecho />
    </>
  );
}
