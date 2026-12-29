// O cliente abre o protótipo e comenta em cima dele.
import { data as resposta, redirect } from "react-router";
import type { Route } from "./+types/revisar";
import { Revisao } from "~/components/Revisao";
import { exigirCliente } from "~/lib/cliente.server";
import { idDoPedido } from "~/lib/conversa.server";
import { avisarAgencia } from "~/lib/email.server";
import { apagarMarcacao, enviarMarcacoes, marcacoesDo, marcar } from "~/lib/marcacoes.server";
import { pegarBriefing } from "~/lib/store.server";

export const meta = () => [{ title: "Comentar a prévia do site | Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

async function meu(request: Request, protocolo: string) {
  const c = await exigirCliente(request);
  const id = await idDoPedido(protocolo, c.id);
  const b = id && (await pegarBriefing(id));
  if (!b) throw resposta(null, { status: 404 });
  return b;
}
export async function loader({ request, params }: Route.LoaderArgs) {
  const b = await meu(request, params.protocolo);
  if (!b.prototipo) throw redirect(`/cliente/pedido/${b.protocolo}`);
  return { url: b.prototipo, empresa: b.empresa, protocolo: b.protocolo, comenta: b.status === "feedback", marcacoes: await marcacoesDo(b.id) };
}
export async function action({ request, params }: Route.ActionArgs) {
  const b = await meu(request, params.protocolo);
  const f = await request.formData();
  switch (f.get("acao")) {
    case "marcar": {
      const erro = await marcar(b.id, f);
      return erro ? resposta({ erro }, { status: 400 }) : { erro: null };
    }
    case "apagar":
      await apagarMarcacao(b.id, Number(f.get("id")) || 0);
      return { erro: null };
    case "enviar": {
      const r = await enviarMarcacoes(b.id, String(f.get("texto") ?? "").slice(0, 1500));
      if ("erro" in r) return resposta({ erro: r.erro }, { status: 400 });
      void avisarAgencia(`Pedido de ajustes: ${b.protocolo}`, r.texto, `/admin/briefing/${b.id}`, "desenvolver", b.responsavel);
      return redirect(`/cliente/pedido/${b.protocolo}`);
    }
  }
  throw resposta(null, { status: 400 });
}
export default function Revisar({ loaderData: d, actionData }: Route.ComponentProps) {
  return <Revisao url={d.url} empresa={d.empresa} voltar={`/cliente/pedido/${d.protocolo}`} marcacoes={d.marcacoes} comenta={d.comenta} erro={actionData?.erro} />;
}
