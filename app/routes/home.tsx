import { Abertura } from "~/components/Abertura";
import { Galeria, Letreiro, Monte, Passos, Servicos } from "~/components/Cenas";
import type { Route } from "./+types/home";
import { Link } from "~/components/Elo";
import { Formatos } from "~/components/Formatos";
import { Titulo } from "~/components/Movimento";
import { Duvidas, Fecho } from "~/components/ui";
import { depoimentosPublicos } from "~/lib/depoimentos.server";
import { seo } from "~/lib/seo";
import { absoluteUrl, DUVIDAS, SITE } from "~/lib/site";

export const meta = () => [
  ...seo({ path: "/" }),
  {
    "script:ld+json": {
      "@context": "https://schema.org",
      "@type": "ProfessionalService",
      name: SITE.name,
      description: SITE.description,
      url: SITE.url,
      logo: absoluteUrl("/logo-512.png"),
      image: absoluteUrl("/og.png"),
      email: SITE.email,
      address: { "@type": "PostalAddress", addressLocality: "Fortaleza", addressRegion: "CE", addressCountry: "BR" },
      areaServed: "BR",
    },
  },
];

export const loader = async () => ({ depoimentos: await depoimentosPublicos() });

export default function Home({ loaderData: { depoimentos } }: Route.ComponentProps) {
  return (
    <>
      <div className="abre-dupla">
        <Abertura />
        <div>
          <Monte />
        </div>
      </div>
      <Letreiro />
      <Servicos />
      <Galeria />
      <Passos />

      <section className="faixa bg-menta">
        <div className="caixa">
          <Titulo className="t2">Dois jeitos de contratar</Titulo>
          <p className="lide mt-5 text-cinza">A diferença é quem cuida do site depois de pronto.</p>
          <Formatos />
          <p className="mt-8">
            <Link to="/planos" className="ligacao">
              Comparar os dois formatos em detalhe
            </Link>
          </p>
        </div>
      </section>

      {depoimentos.length > 0 && (
        <section className="escuro faixa">
          <div className="caixa">
            <Titulo className="t2">Quem já trabalhou com a gente</Titulo>
            <ul className="mt-12 grid gap-x-14 gap-y-12 md:grid-cols-2">
              {depoimentos.map((d) => (
                <li key={d.nome + d.texto}>
                  <figure>
                    <blockquote className="lide break-words whitespace-pre-line">{d.texto}</blockquote>
                    <figcaption className="mt-5 break-words">
                      <strong className="text-verde">{d.nome}</strong>
                      {d.negocio && <span className="block text-nevoa">{d.negocio}</span>}
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="caixa faixa grid gap-10 lg:grid-cols-[1fr_1.7fr]">
        <Titulo className="t2">Dúvidas comuns</Titulo>
        <Duvidas itens={DUVIDAS} />
      </section>

      <Fecho />
    </>
  );
}
