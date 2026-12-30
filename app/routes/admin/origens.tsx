// De onde vieram os pedidos e quais origens viraram contrato.
import { Link, useSearchParams } from "react-router";
import { Voltar } from "~/components/Painel";
import type { Route } from "./+types/origens";
import { exigir } from "~/lib/auth.server";
import { origens } from "~/lib/origens.server";
import { reais } from "~/lib/precos";

const PERIODOS = [
  [30, "30 dias"],
  [90, "90 dias"],
  [365, "1 ano"],
  [0, "Desde o começo"],
] as const;

export async function loader({ request }: Route.LoaderArgs) {
  await exigir(request, "propostas", "financeiro");
  const dias = Number(new URL(request.url).searchParams.get("dias") ?? 90);
  return { lista: await origens(PERIODOS.some(([d]) => d === dias) ? dias : 90) };
}
export default function Origens({ loaderData }: Route.ComponentProps) {
  const { lista } = loaderData;
  const dias = Number(useSearchParams()[0].get("dias") ?? 90);
  return (
    <>
      <Voltar to="/admin/pedidos">Voltar para os pedidos</Voltar>
      <h1 className="t2 mt-5">De onde vêm os pedidos</h1>
      <p className="lide mt-4 text-cinza">Veja qual anúncio traz quem fecha, e não só quem clica.</p>
      <nav aria-label="Período" className="mt-6 flex flex-wrap gap-2">
        {PERIODOS.map(([d, l]) => (
          <Link key={d} to={`?dias=${d}`} aria-current={d === dias ? "page" : undefined} className={`border-2 border-preto px-4 py-2 font-semibold ${d === dias ? "bg-preto text-white" : "hover:bg-menta"}`}>
            {l}
          </Link>
        ))}
      </nav>
      {lista.length === 0 ? (
        <p className="mt-10 text-cinza">Nenhum pedido neste período.</p>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left tabular-nums">
            <thead className="border-b-2 border-preto">
              <tr>
                <th className="py-2 pr-6">Origem</th>
                <th className="py-2 pr-6 text-right">Pedidos</th>
                <th className="py-2 pr-6 text-right">Fecharam</th>
                <th className="py-2 text-right">Já recebido</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((o) => (
                <tr key={o.nome + o.anuncio} className="border-b border-linha align-top">
                  <td className="py-3 pr-6 break-words">
                    <span className="font-semibold">{o.nome}</span>
                    {o.anuncio && <span className="block text-[0.95rem] text-cinza">Anúncio: {o.anuncio}</span>}
                  </td>
                  <td className="py-3 pr-6 text-right">{o.pedidos}</td>
                  <td className="py-3 pr-6 text-right">
                    {o.fechados} <span className="text-cinza">({Math.round((o.fechados / o.pedidos) * 100)}%)</span>
                  </td>
                  <td className="py-3 text-right">{reais(o.recebido)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-8 max-w-[46rem] text-cinza">
        Fechou quer dizer que o cliente assinou o termo. Para separar os anúncios, use em cada um um endereço próprio, como <span className="font-semibold text-preto [overflow-wrap:anywhere]">/servicos/landing-page?utm_source=instagram&utm_campaign=dezembro&utm_content=video-1</span>.
      </p>
    </>
  );
}
