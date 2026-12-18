import { data as resposta, Form, Link } from "react-router";
import type { Route } from "./+types/chamado";
import { Conversa } from "~/components/Painel";
import { exigirCliente } from "~/lib/cliente.server";
import { chamadoDoCliente, escrever, lerMensagens, mudarChamado } from "~/lib/conversa.server";
import { avisarAgencia } from "~/lib/email.server";
import { CHAMADO } from "~/lib/pedidos";

async function meuChamado(request: Request, id: string) {
  const c = await exigirCliente(request);
  const h = await chamadoDoCliente(Number(id) || 0, c.id);
  if (!h) throw resposta(null, { status: 404 });
  return h;
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const h = await meuChamado(request, params.id);
  return { assunto: h.assunto, status: h.status, empresa: h.empresa, mensagens: await lerMensagens({ chamado: h.id }, "cliente") };
}

export async function action({ request, params }: Route.ActionArgs) {
  const h = await meuChamado(request, params.id);
  const f = await request.formData();
  if (f.get("acao") === "resolver") {
    await mudarChamado(h.id, "resolvido");
    return { erro: null };
  }
  const texto = String(f.get("texto") ?? "");
  const erro = await escrever({ chamado: h.id }, "cliente", texto);
  if (erro) return resposta({ erro }, { status: 400 });
  void avisarAgencia(`Mensagem no chamado "${h.assunto}"`, texto, `/admin/chamados/${h.id}`);
  return { erro: null };
}

export default function ChamadoCliente({ loaderData }: Route.ComponentProps) {
  const h = loaderData;
  return (
    <div className="caixa max-w-[60rem] py-12">
      <Link to="/cliente/ajuda" className="ligacao">
        Voltar para Ajuda
      </Link>
      <h1 className="mt-6 text-[clamp(2rem,4vw,3.2rem)] break-words">{h.assunto}</h1>
      <div className="mt-3 mb-10 flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="text-cinza">
          {CHAMADO[h.status]}
          {h.empresa && `, sobre ${h.empresa}`}
        </p>
        {h.status !== "resolvido" && (
          <Form method="post">
            <button name="acao" value="resolver" className="ligacao py-2">
              Já resolvi, encerrar
            </button>
          </Form>
        )}
      </div>
      <Conversa mensagens={h.mensagens} eu="cliente" outro="Mídia Kest" vazio="" rotulo={h.status === "resolvido" ? "Escrever e reabrir o chamado" : "Responder"} />
    </div>
  );
}
