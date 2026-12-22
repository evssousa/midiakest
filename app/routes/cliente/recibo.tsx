// Recibo de um pagamento do cliente.
import { data as resposta } from "react-router";
import type { Route } from "./+types/recibo";
import { Recibo } from "~/components/Recibo";
import { exigirCliente } from "~/lib/cliente.server";
import { dadosRecibo } from "~/lib/contratacao.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  const c = await exigirCliente(request);
  const r = await dadosRecibo(Number(params.id) || 0, c.id);
  if (!r) throw resposta(null, { status: 404 });
  return { r };
}

export const meta = () => [{ title: "Recibo | Mídia Kest" }, { name: "robots", content: "noindex" }];

export default function ReciboCliente({ loaderData }: Route.ComponentProps) {
  return <Recibo r={loaderData.r} voltar="/cliente/financeiro" rotuloVoltar="Financeiro" />;
}
