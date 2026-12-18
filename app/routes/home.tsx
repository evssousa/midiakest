import { useEffect, useRef, useState } from "react";
import { Form, Link } from "react-router";
import { Formatos } from "~/components/Formatos";
import { Preview } from "~/components/Preview";
import { CardProjeto, Duvidas, Fecho } from "~/components/ui";
import { seo } from "~/lib/seo";
import { absoluteUrl, DUVIDAS, PROCESSO, PROJETOS, SERVICOS, SITE, TIPO_LABEL, type PreviewKind } from "~/lib/site";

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

const TIPOS: PreviewKind[] = ["loja", "landing", "institucional", "sistema", "portal"];

function Hero() {
  const [tipo, setTipo] = useState<PreviewKind>("loja");
  const [nome, setNome] = useState("");
  const mexeu = useRef(false);

  // Mostra cada tipo uma única vez e para; qualquer ação da pessoa encerra a demonstração.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let n = 0;
    const t = setInterval(() => {
      if (mexeu.current) return clearInterval(t);
      n++;
      setTipo(TIPOS[n % TIPOS.length]);
      if (n === TIPOS.length) clearInterval(t);
    }, 3200);
    return () => clearInterval(t);
  }, []);
  const parar = () => {
    mexeu.current = true;
  };

  return (
    <section className="hero escuro">
      <span className="hero-plano" aria-hidden="true" />
      <div className="caixa hero-grade">
        <div>
          <h1 className="t1">Diga o que você precisa. A gente desenvolve.</h1>
          <p className="lide mt-6 text-nevoa">Escolha o tipo de projeto, escreva o nome da sua empresa e veja uma amostra. O seu pedido começa aqui.</p>
          <Form action="/briefing" className="mt-8 grid gap-6" onFocus={parar} onPointerDown={parar}>
            <fieldset>
              <legend className="mb-3 font-bold">Eu preciso de</legend>
              <div className="flex flex-wrap gap-2">
                {TIPOS.map((t) => (
                  <label key={t} className="opcao">
                    <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} />
                    {TIPO_LABEL[t]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block max-w-[26rem]">
              <span className="mb-2 block font-bold">Para a empresa</span>
              <input name="empresa" className="entrada" maxLength={60} placeholder="Nome da sua empresa" autoComplete="organization" value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4 pl-1">
              <button className="btn">Continuar no briefing</button>
              <Link to="/portfolio" className="ligacao py-2">
                Ver o portfólio
              </Link>
            </div>
          </Form>
        </div>
        <Preview kind={tipo} nome={nome} />
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Hero />

      <section className="caixa faixa">
        <h2 className="t2 max-w-[18ch]">Um projeto para cada fase do negócio</h2>
        <ul className="servicos mt-12">
          {SERVICOS.map((s) => (
            <li key={s.slug}>
              <Link to={`/servicos/${s.slug}`} className="servico">
                <h3 className="text-[clamp(1.6rem,3vw,2.3rem)]">{TIPO_LABEL[s.tipo]}</h3>
                <p className="max-w-[34rem]">{s.resumo}</p>
                <span className="ligacao justify-self-start decoration-preto">Conhecer</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="faixa bg-menta">
        <div className="caixa">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="t2 max-w-[16ch]">Alguns dos nossos projetos</h2>
            <Link to="/portfolio" className="btn btn-preto">
              Ver todo o portfólio
            </Link>
          </div>
          <div className="mt-12 grid gap-x-10 gap-y-14 md:grid-cols-2">
            {PROJETOS.slice(0, 4).map((p) => (
              <CardProjeto key={p.id} p={p} />
            ))}
          </div>
        </div>
      </section>

      <section className="faixa bg-verde">
        <div className="caixa">
          <h2 className="t2 max-w-[17ch]">Do briefing ao site no ar, em cinco passos</h2>
          <ol className="degraus mt-14">
            {PROCESSO.map((p, k) => (
              <li key={p.t} style={{ "--i": k } as React.CSSProperties}>
                <span className="degrau-n" aria-hidden="true">
                  <span>{k + 1}</span>
                </span>
                <h3 className="mt-5 text-[1.3rem] [font-stretch:104%]">{p.t}</h3>
                <p className="mt-2">{p.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="caixa faixa">
        <h2 className="t2 max-w-[20ch]">Dois jeitos de contratar</h2>
        <p className="lide mt-5 text-cinza">A diferença é quem cuida do site depois de pronto.</p>
        <Formatos />
        <p className="mt-8">
          <Link to="/planos" className="ligacao">
            Comparar os dois formatos em detalhe
          </Link>
        </p>
      </section>

      <section className="caixa grid gap-10 pb-[clamp(4.5rem,10vw,8.5rem)] lg:grid-cols-[1fr_1.7fr]">
        <h2 className="t2">Dúvidas comuns</h2>
        <Duvidas itens={DUVIDAS} />
      </section>

      <Fecho />
    </>
  );
}
