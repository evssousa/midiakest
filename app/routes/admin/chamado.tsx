import { data as resposta, Form, Link } from "react-router";
import type { Route } from "./+types/chamado";
import { Conversa } from "~/components/Painel";
import { requireAdmin } from "~/lib/auth.server";
import { chamado, escrever, lerMensagens, mudarChamado } from "~/lib/conversa.server";
import { avisarCliente } from "~/lib/email.server";
import { CHAMADO } from "~/lib/pedidos";

async function pegar(id: string) {
  const h = await chamado(Number(id) || 0);
  if (!h) throw resposta(null, { status: 404 });
  return h;
}

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireAdmin(request);
  const h = await pegar(params.id);
  return { h, mensagens: await lerMensagens({ chamado: h.id }, "agencia") };
}

export async function action({ request, params }: Route.ActionArgs) {
  await requireAdmin(request);
  const h = await pegar(params.id);
  const f = await request.formData();
  if (f.get("acao") === "resolver") {
    await mudarChamado(h.id, "resolvido");
    return { erro: null };
  }
  const texto = String(f.get("texto") ?? "");
  const erro = await escrever({ chamado: h.id }, "agencia", texto);
  if (erro) return resposta({ erro }, { status: 400 });
  void avisarCliente(h.email, `Resposta no chamado "${h.assunto}"`, texto, `/cliente/ajuda/${h.id}`);
  return { erro: null };
}

export default function ChamadoAdmin({ loaderData }: Route.ComponentProps) {
  const { h, mensagens } = loaderData;
  return (
    <div className="max-w-[60rem]">
      <Link to="/admin/chamados" className="ligacao">
        Voltar para os chamados
      </Link>
      <h1 className="mt-6 text-[clamp(2rem,4vw,3.2rem)] break-words">{h.assunto}</h1>
      <div className="mt-3 mb-10 flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="text-cinza">
          {h.status === "aberto" ? "Esperando você" : CHAMADO[h.status]}, de {h.cliente}
        </p>
        {h.briefingId && (
          <Link to={`/admin/briefing/${h.briefingId}`} className="ligacao">
            Pedido de {h.empresa}
          </Link>
        )}
        {h.status !== "resolvido" && (
          <Form method="post">
            <button name="acao" value="resolver" className="ligacao py-2">
              Marcar como resolvido
            </button>
          </Form>
        )}
      </div>
      <Conversa mensagens={mensagens} eu="agencia" outro={h.cliente} vazio="" rotulo="Responder" />
    </div>
  );
}
