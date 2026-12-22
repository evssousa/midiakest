import { BotaoAjuda } from "~/components/Assistente";
import { Link } from "~/components/Elo";
import { Topo } from "~/components/ui";
import { seo } from "~/lib/seo";
import { SITE } from "~/lib/site";

export const meta = () => seo({ title: "Contato", path: "/contato", description: "Peça uma proposta pelo briefing, tire uma dúvida com o assistente ou escreva para uma pessoa da Mídia Kest." });

export default function Contato() {
  return (
    <>
      <Topo titulo="Fale com a gente">Já sabe o que precisa? O briefing é o caminho mais curto até a proposta. Se for só uma dúvida, pergunte aqui no site.</Topo>
      <div className="caixa faixa grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="grid content-start justify-items-start gap-6 bg-verde p-[clamp(1.75rem,5vw,4rem)]">
          <h2 className="t2 max-w-[14ch]">Quero uma proposta</h2>
          <p className="lide">São cinco etapas com perguntas simples sobre o seu negócio. Com as respostas, a gente prepara valor e prazo.</p>
          <Link to="/briefing" className="btn btn-preto ml-1">
            Preencher o briefing
          </Link>
        </section>
        <section className="escuro grid content-start justify-items-start gap-6 p-[clamp(1.75rem,4vw,3rem)]">
          <h2 className="t3">Tenho uma dúvida</h2>
          <p className="text-nevoa">O assistente responde na hora. Se ele não souber, uma pessoa da agência responde.</p>
          <BotaoAjuda className="btn ml-1">Perguntar agora</BotaoAjuda>
          <Link to="/ajuda#pessoa" className="ligacao">
            Escrever para uma pessoa
          </Link>
          <dl className="grid gap-4">
            {SITE.email && (
              <div>
                <dt className="font-semibold">E-mail</dt>
                <dd>
                  <a href={`mailto:${SITE.email}`} className="ligacao break-all">
                    {SITE.email}
                  </a>
                </dd>
              </div>
            )}
            {SITE.instagram && (
              <div>
                <dt className="font-semibold">Instagram</dt>
                <dd>
                  <a href={`https://instagram.com/${SITE.instagram}`} target="_blank" rel="noreferrer" className="ligacao">
                    @{SITE.instagram}
                  </a>
                </dd>
              </div>
            )}
            <div>
              <dt className="font-semibold">Onde atendemos</dt>
              <dd className="text-nevoa">Todo o Brasil, pela internet.</dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  );
}
