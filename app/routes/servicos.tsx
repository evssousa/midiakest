import { useServicos } from "~/components/Casca";
import { Link } from "~/components/Elo";
import { Preview } from "~/components/Preview";
import { Fecho, Lista, Topo } from "~/components/ui";
import { seo } from "~/lib/seo";
import { TIPO_LABEL } from "~/lib/site";

export const meta = () =>
  seo({ title: "Serviços", path: "/servicos", description: "Criação de landing page, site institucional, loja virtual, sistema web, blog e portal." });

export default function Servicos() {
  const servicos = useServicos();
  return (
    <>
      <Topo titulo="O que a gente desenvolve">Cada serviço tem uma página com o que está incluído e as dúvidas mais comuns.</Topo>
      <div className="caixa faixa grid gap-[clamp(4.5rem,9vw,8rem)]">
        {servicos.map((s, k) => (
          <section key={s.slug} id={s.slug} className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className={k % 2 ? "lg:order-2" : ""}>
              <h2 className="t2">{TIPO_LABEL[s.tipo]}</h2>
              <p className="lide mt-5 mb-7 text-cinza">{s.resumo}</p>
              <Lista itens={s.inclui} />
              <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4 pl-1">
                <Link to={`/briefing?tipo=${s.tipo}`} className="btn">
                  Pedir proposta
                </Link>
                <Link to={`/servicos/${s.slug}`} className="ligacao py-2">
                  Saber mais<span className="sr-only"> sobre {TIPO_LABEL[s.tipo]}</span>
                </Link>
              </div>
            </div>
            <Preview kind={s.tipo} />
          </section>
        ))}
      </div>
      <Fecho />
    </>
  );
}
