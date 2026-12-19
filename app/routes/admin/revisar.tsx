// A equipe vê os comentários do cliente em cima do protótipo e marca o que já fez.
import { data as resposta, redirect } from "react-router";
import type { Route } from "./+types/revisar";
import { Revisao } from "~/components/Revisao";
import { conferir, exigir } from "~/lib/auth.server";
import { marcacoesDo, resolverMarcacao } from "~/lib/marcacoes.server";
import { pegarBriefing } from "~/lib/store.server";

export const meta = () => [{ title: "Comentários do protótipo | Painel Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export async function loader({ request, params }: Route.LoaderArgs) {
  await exigir(request, "pedidos");
  const b = await pegarBriefing(Number(params.id) || 0);
  if (!b) throw resposta(null, { status: 404 });
  if (!b.prototipo) throw redirect(`/admin/briefing/${b.id}`);
  return { id: b.id, url: b.prototipo, empresa: b.empresa, marcacoes: (await marcacoesDo(b.id)).filter((m) => m.enviada) };
}
export async function action({ request, params }: Route.ActionArgs) {
  const eu = await exigir(request, "pedidos");
  conferir(eu, "desenvolver");
  const f = await request.formData();
  await resolverMarcacao(Number(params.id) || 0, Number(f.get("id")) || 0, f.get("acao") === "feita");
  return { erro: null };
}
export default function RevisarAdmin({ loaderData: d }: Route.ComponentProps) {
  return <Revisao agencia url={d.url} empresa={d.empresa} voltar={`/admin/briefing/${d.id}`} marcacoes={d.marcacoes} />;
}
