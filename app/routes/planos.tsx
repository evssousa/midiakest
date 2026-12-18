import { Formatos } from "~/components/Formatos";
import { Duvidas, Fecho, Topo } from "~/components/ui";
import { seo } from "~/lib/seo";
import { COMPARACAO, DUVIDAS, PLANOS } from "~/lib/site";

export const meta = () =>
  seo({ title: "Planos", path: "/planos", description: "Dois jeitos de contratar: site completo por valor único, para a sua hospedagem, ou entrada mais mensalidade, com hospedagem e suporte da Mídia Kest." });

export default function Planos() {
  return (
    <>
      <Topo titulo="Pague uma vez ou deixe com a gente">O desenvolvimento é o mesmo. O que muda é quem cuida do site depois que ele vai ao ar.</Topo>
      <div className="caixa pb-[clamp(4.5rem,10vw,8.5rem)]">
        <Formatos />
      </div>

      <section className="faixa bg-menta">
        <div className="caixa">
          <h2 className="t2">Lado a lado</h2>
          {/* No celular cada linha vira um bloco; os rótulos das colunas aparecem dentro da célula. */}
          <table className="mt-10 w-full text-left max-md:block">
            <thead className="max-md:sr-only">
              <tr className="border-b-2 border-preto">
                <td className="w-[28%]" />
                {PLANOS.map((p) => (
                  <th key={p.id} scope="col" className="py-4 pr-6 text-xl font-semibold">
                    {p.nome}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="max-md:block">
              {COMPARACAO.map((c) => (
                <tr key={c.item} className="border-b border-preto/25 max-md:grid max-md:gap-2 max-md:py-5">
                  <th scope="row" className="py-4 pr-6 align-top font-semibold max-md:p-0 max-md:text-lg">
                    {c.item}
                  </th>
                  {PLANOS.map((p) => (
                    <td key={p.id} className="py-4 pr-6 align-top max-md:p-0">
                      <span className="font-semibold text-verde-escuro md:hidden">{p.nome}: </span>
                      {c[p.id]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="caixa faixa grid gap-10 lg:grid-cols-[1fr_1.7fr]">
        <h2 className="t2">Dúvidas sobre valores</h2>
        <Duvidas itens={DUVIDAS.slice(0, 5)} />
      </section>
      <Fecho />
    </>
  );
}
