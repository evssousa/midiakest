import { Link } from "~/components/Elo";
import { BotaoWhats, Topo } from "~/components/ui";
import { seo } from "~/lib/seo";
import { SITE } from "~/lib/site";

export const meta = () => seo({ title: "Contato", path: "/contato", description: `Fale com a Mídia Kest pelo WhatsApp ${SITE.whatsappLabel}, por e-mail ou peça uma proposta pelo briefing.` });

export default function Contato() {
  return (
    <>
      <Topo titulo="Fale com a gente">Já sabe o que precisa? O briefing é o caminho mais curto até a proposta. Se for só uma dúvida, chame no WhatsApp.</Topo>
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
          <BotaoWhats className="btn ml-1">Chamar no WhatsApp</BotaoWhats>
          <dl className="grid gap-4">
            <div>
              <dt className="font-semibold">WhatsApp</dt>
              <dd className="text-nevoa">{SITE.whatsappLabel}</dd>
            </div>
            <div>
              <dt className="font-semibold">E-mail</dt>
              <dd>
                <a href={`mailto:${SITE.email}`} className="ligacao break-all">
                  {SITE.email}
                </a>
              </dd>
            </div>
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
              <dt className="font-semibold">Onde estamos</dt>
              <dd className="text-nevoa">{SITE.cidade}. Atendemos todo o Brasil pela internet.</dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  );
}
