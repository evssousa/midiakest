// Simulação de preço. Só existe para o público quando está ligada no painel; a agência pode ver antes de ligar.
import { useEffect, useMemo, useState } from "react";
import { redirect, useSearchParams } from "react-router";
import type { Route } from "./+types/simular";
import { CampoForm } from "~/components/CampoForm";
import { Link } from "~/components/Elo";
import { PainelEstimativa } from "~/components/Estimativa";
import { quemE } from "~/lib/auth.server";
import { CAMPOS, limpar, visivel, type Respostas } from "~/lib/briefing";
import { acrescimo, calcular, desativados, estimativaCurta, faixa, reais, temPreco } from "~/lib/precos";
import { comRascunho, guardarRascunho } from "~/lib/rascunho";
import { seo } from "~/lib/seo";
import { pegarPrecos, precosPublicos } from "~/lib/store.server";

export const meta = () => seo({ title: "Simular preço", path: "/simular", description: "Escolha o tipo de site e o que ele precisa ter e veja na hora uma faixa de preço, com valor único ou mensalidade." });

export async function loader({ request }: Route.LoaderArgs) {
  const publicos = await precosPublicos();
  if (publicos) return { precos: publicos, previa: false };
  if ((await quemE(request))?.acessos.includes("precos")) {
    const precos = await pegarPrecos();
    if (temPreco(precos)) return { precos, previa: true };
    throw redirect("/admin/precos");
  }
  throw redirect("/briefing");
}

const PERGUNTAS = ["tipo", "paginas", "produtos", "recursos"].map((id) => CAMPOS.find((c) => c.id === id)!);
const TITULO: Record<string, string> = { tipo: "O que você quer fazer?", paginas: "Quais páginas?", produtos: "Quantos produtos?", recursos: "O que ele precisa ter?" };

export default function Simular({ loaderData }: Route.ComponentProps) {
  const { precos, previa } = loaderData;
  const fora = useMemo(() => desativados(precos), [precos]);
  const [params] = useSearchParams();
  const [r, setR] = useState<Respostas>(() => limpar({ tipo: params.get("tipo") }, fora));
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    setR((a) => limpar(comRascunho(a), fora));
    setPronto(true);
  }, []);
  useEffect(() => {
    if (pronto) guardarRascunho(r);
  }, [r, pronto]);

  const limpo = useMemo(() => limpar(r, fora), [r, fora]);
  const e = useMemo(() => calcular(limpo, precos), [limpo, precos]);

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(24rem,32rem)]">
      <div className="min-w-0">
        <div className="px-5 py-12 lg:py-16 lg:pr-16 lg:pl-[max(var(--lado),calc((100vw-84rem)/2))]">
          {previa && (
            <p className="mb-8 border-l-8 border-verde bg-menta p-4">
              Prévia: só você está vendo. Para abrir ao público, ligue a simulação em{" "}
              <Link to="/admin/precos" className="ligacao">
                Preços
              </Link>
              .
            </p>
          )}
          <h1 className="t2 max-w-[14ch]">Quanto custa o seu site?</h1>
          <p className="lide mt-5 text-cinza">Marque o que você quer e o valor aparece na hora. Depois é só levar as escolhas para o briefing.</p>
          <div className="mt-12 grid gap-12">
            {PERGUNTAS.filter((c) => visivel(c, r) && (c.id === "tipo" || (r.tipo && r.tipo !== "outro"))).map((c) => {
              const n = precos.paginasInclusas;
              const ajuda =
                c.id === "paginas" && n !== null && precos.paginaExtra !== null
                  ? `${n} ${n === 1 ? "página já está incluída" : "páginas já estão incluídas"}. Cada página a mais soma ${reais(precos.paginaExtra)}.`
                  : undefined;
              return (
                <CampoForm
                  key={c.id}
                  c={{ ...c, label: TITULO[c.id], obrigatorio: true, ajuda }}
                  r={r}
                  fora={fora}
                  extra={c.id === "recursos" ? (v) => acrescimo(precos, v) : undefined}
                  mudar={(v) => setR((a) => ({ ...a, [c.id]: v }))}
                />
              );
            })}
            {r.tipo === "outro" && (
              <p className="lide">
                Sem problema. Conte no briefing o que você precisa resolver, e a gente recomenda o tipo certo com o valor.{" "}
                <Link to="/briefing" className="ligacao">
                  Ir para o briefing
                </Link>
              </p>
            )}
          </div>
        </div>
        {e && (
          <div className="escuro sticky bottom-0 z-20 flex items-center justify-between gap-4 px-5 py-3 lg:hidden">
            <p className="text-xl font-medium tracking-[-0.03em]">{faixa(e.entrega, e.aberta)}</p>
            <a href="#resultado" className="ligacao shrink-0 py-2">
              Ver a conta
            </a>
          </div>
        )}
      </div>

      <aside id="resultado" aria-label="Resultado da simulação" className="escuro">
        <div className="grid content-start gap-8 px-5 py-12 lg:sticky lg:top-0 lg:max-h-svh lg:overflow-y-auto lg:px-10 lg:pt-28 lg:pb-12">
          <PainelEstimativa e={e} tipo={r.tipo} detalhes grande titulo="O seu site" />
          {e && (
            <Link to="/briefing" className="btn ml-1 justify-self-start">
              Continuar no briefing
            </Link>
          )}
          <p className="sr-only" role="status">
            {e ? estimativaCurta(e, "") : ""}
          </p>
        </div>
      </aside>
    </div>
  );
}
