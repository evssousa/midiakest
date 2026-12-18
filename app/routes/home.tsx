import { Abertura } from "~/components/Abertura";
import { Galeria, Letreiro, Monte, Passos, Servicos } from "~/components/Cenas";
import { Link } from "~/components/Elo";
import { Formatos } from "~/components/Formatos";
import { Titulo } from "~/components/Movimento";
import { Duvidas, Fecho } from "~/components/ui";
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
      telephone: `+${SITE.whatsapp}`,
      address: { "@type": "PostalAddress", addressLocality: "Fortaleza", addressRegion: "CE", addressCountry: "BR" },
      areaServed: "BR",
    },
  },
];

export default function Home() {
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

      <section className="caixa faixa grid gap-10 lg:grid-cols-[1fr_1.7fr]">
        <Titulo className="t2">Dúvidas comuns</Titulo>
        <Duvidas itens={DUVIDAS} />
      </section>

      <Fecho />
    </>
  );
}
