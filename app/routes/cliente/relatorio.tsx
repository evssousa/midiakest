// Relatório do mês do site cuidado, para o cliente.
import { data as resposta, Link } from "react-router";
import type { Route } from "./+types/relatorio";
import { RelatorioMes } from "~/components/Relatorio";
import { exigirCliente } from "~/lib/cliente.server";
import { idDoPedido } from "~/lib/conversa.server";
import { mesAnterior, mesesDesde, relatorioDe } from "~/lib/relatorio.server";
import { siteDoPedido } from "~/lib/sites.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  const c = await exigirCliente(request);
  const id = await idDoPedido(params.protocolo, c.id);
  const s = id && (await siteDoPedido(id));
  if (!s) throw resposta(null, { status: 404 });
  const meses = mesesDesde(s.criadoEm);
  const mes = new URL(request.url).searchParams.get("mes") ?? mesAnterior();
  return { protocolo: params.protocolo, r: await relatorioDe(s, meses.includes(mes) ? mes : meses[0]), meses };
}
export default function RelatorioCliente({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="caixa py-12">
      <div className="mb-8 flex flex-wrap gap-x-8 gap-y-2 print:hidden">
        <Link to={`/cliente/pedido/${d.protocolo}`} className="ligacao">
          Voltar para o pedido
        </Link>
        <button type="button" className="ligacao" onClick={() => print()}>
          Imprimir ou salvar em PDF
        </button>
      </div>
      <RelatorioMes r={d.r} meses={d.meses} />
    </div>
  );
}
