// O mesmo recibo que o cliente vê, para a agência conferir ou mandar.
import { data as resposta } from "react-router";
import type { Route } from "./+types/recibo";
import { Recibo } from "~/components/Recibo";
import { exigir } from "~/lib/auth.server";
import { dadosRecibo } from "~/lib/contratacao.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  await exigir(request, "financeiro");
  const r = await dadosRecibo(Number(params.id) || 0);
  if (!r) throw resposta(null, { status: 404 });
  return { r };
}

export const meta = () => [{ title: "Recibo | Painel" }, { name: "robots", content: "noindex" }];

export default function ReciboAdmin({ loaderData }: Route.ComponentProps) {
  return <Recibo r={loaderData.r} voltar="/admin/financeiro" rotuloVoltar="Financeiro" agencia />;
}
