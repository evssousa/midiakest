import { data, redirect } from "react-router";
import type { Route } from "./+types/servico";
import { BotaoAjuda } from "~/components/Assistente";
import { Link } from "~/components/Elo";
import { Inclina, Titulo } from "~/components/Movimento";
import { Preview } from "~/components/Preview";
import { CardProjeto, Duvidas, Fecho, Lista } from "~/components/ui";
import { MODELOS } from "~/lib/modelos";
import { seo } from "~/lib/seo";
import { absoluteUrl, PROJETOS, servicoPorSlug, SITE, TIPO_LABEL } from "~/lib/site";
import { foraDoSite } from "~/lib/store.server";

export async function loader({ params }: Route.LoaderArgs) {
  const servico = servicoPorSlug(params.slug);
  if (!servico) throw data(null, { status: 404 });
  if ((await foraDoSite()).tipos.includes(servico.tipo)) throw redirect("/servicos");
  return { servico };
}

export const meta = ({ loaderData }: Route.MetaArgs) => {
  if (!loaderData) return [{ title: "Página não encontrada | Mídia Kest" }];
  const s = loaderData.servico;
  return [
    ...seo({ title: s.titulo, description: s.intro, path: `/servicos/${s.slug}` }),
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "Service",
        name: TIPO_LABEL[s.tipo],
        description: s.resumo,
        url: absoluteUrl(`/servicos/${s.slug}`),
        areaServed: "BR",
        provider: { "@type": "ProfessionalService", name: SITE.name, url: SITE.url },
      },
    },
  ];
};

export default function ServicoPagina({ loaderData }: Route.ComponentProps) {
  const s = loaderData.servico;
  const nome = TIPO_LABEL[s.tipo];
  const projetos = PROJETOS.filter((p) => p.tipo === s.tipo).slice(0, 2);
  return (
    <>
      <section className="hero escuro">
        <span className="hero-plano" aria-hidden="true" />
        <div className="caixa hero-grade">
          <div>
            <Titulo as="h1" ja className="text-[clamp(2.6rem,5.6vw,5.25rem)] !leading-[0.96]">
              {s.titulo}
            </Titulo>
            <p className="lide mt-6 text-nevoa">{s.intro}</p>
            <div className="mt-8 flex flex-wrap gap-5 pl-1">
              <Link to={`/briefing?tipo=${s.tipo}`} className="btn">
                Pedir proposta
              </Link>
              {MODELOS.some((m) => m.tipo === s.tipo) ? (
                <Link to="/modelos" className="btn btn-linha">
                  Ver exemplos
                </Link>
              ) : (
                <BotaoAjuda />
              )}
            </div>
          </div>
          <Inclina><Preview kind={s.tipo} /></Inclina>
        </div>
      </section>

      <section className="caixa faixa grid gap-14 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="t2 mb-8">O que está incluído</h2>
          <Lista itens={s.inclui} />
        </div>
        <div>
          <h2 className="t2 mb-8">Para quem serve</h2>
          <Lista itens={s.para} />
        </div>
      </section>

      {projetos.length > 0 && (
        <section className="faixa bg-menta">
          <div className="caixa">
            <h2 className="t2">Do nosso portfólio</h2>
            <div className="mt-12 grid gap-x-10 gap-y-14 md:grid-cols-2">
              {projetos.map((p) => (
                <CardProjeto key={p.id} p={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className={`caixa grid gap-10 lg:grid-cols-[1fr_1.7fr] ${projetos.length ? "faixa" : "pb-[clamp(4.5rem,10vw,8.5rem)]"}`}>
        <h2 className="t2">Antes de pedir</h2>
        <Duvidas itens={s.perguntas} />
      </section>
      <Fecho para={`/briefing?tipo=${s.tipo}`} />
    </>
  );
}
