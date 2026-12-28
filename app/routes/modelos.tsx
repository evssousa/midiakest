import { useServicos } from "~/components/Casca";
import { Link } from "~/components/Elo";
import { CardModelo } from "~/components/Modelos";
import { Fecho, Topo } from "~/components/ui";
import { RODADAS } from "~/lib/briefing";
import { MODELOS } from "~/lib/modelos";
import { seo } from "~/lib/seo";
import { TIPO_LABEL } from "~/lib/site";

export const meta = () =>
  seo({ title: "Exemplos dos nossos sites e sistemas", path: "/modelos", description: "Veja como são os sites e sistemas da Mídia Kest: exemplos de landing page, site institucional, loja, portal e sistema web para abrir e navegar no computador e no celular." });

const MUDA = [
  ["Entra o que é seu", "Nome, logo, cores, letras, fotos, textos e preços."],
  ["A abertura é outra", "A primeira tela e pelo menos mais uma parte são feitas de novo para o seu negócio."],
  ["A ordem acompanha você", "Tiramos o que não serve, mudamos o que vem primeiro e somamos os recursos que você marcar no briefing."],
];

export default function Modelos() {
  // Tipo desativado em Preços não é oferecido aqui.
  const grupos = useServicos()
    .map((s) => ({ tipo: s.tipo, lista: MODELOS.filter((m) => m.tipo === s.tipo) }))
    .filter((g) => g.lista.length);
  return (
    <>
      <Topo titulo="Como são os nossos sites">
        <p>Aqui estão alguns exemplos de projetos, para você ver o que dá para ter no seu. Abra, role a página e mexa em tudo. São só exemplos, com negócios inventados: os trabalhos feitos para clientes estão no <Link to="/portfolio" className="ligacao">portfólio</Link>.</p>
      </Topo>
      {grupos.map((g, i) => (
        <section key={g.tipo} className={`faixa ${i % 2 ? "bg-menta" : ""}`} aria-labelledby={`tipo-${g.tipo}`}>
          <div className="caixa">
            <h2 id={`tipo-${g.tipo}`} className="t1">
              {TIPO_LABEL[g.tipo]}
            </h2>
            <div className="mt-[clamp(3rem,6vw,5.5rem)] grid gap-[clamp(5rem,9vw,9rem)]">
              {g.lista.map((m) => (
                <CardModelo key={m.id} m={m} />
              ))}
            </div>
          </div>
        </section>
      ))}
      <section className="faixa bg-verde">
        <div className="caixa grid gap-12 lg:grid-cols-[1fr_1.25fr] lg:gap-20">
          <h2 className="t2">O exemplo é o ponto de partida</h2>
          <div>
            <dl className="grid gap-7">
              {MUDA.map(([t, d]) => (
                <div key={t}>
                  <dt className="t3">{t}</dt>
                  <dd className="mt-2">{d}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-10 border-t-2 border-preto pt-7">
              <h3 className="t3">Nenhum combinou?</h3>
              <p className="mt-2">Fazemos um desenho só seu, criado do zero, com até {RODADAS} rodadas de ajuste antes de construir. Custa mais e leva mais tempo.</p>
              <Link to="/briefing?visual=exclusivo" className="btn btn-preto mt-6 ml-1">
                Pedir visual exclusivo
              </Link>
            </div>
          </div>
        </div>
      </section>
      <Fecho />
    </>
  );
}
