import { data as resposta, Form, Link, redirect } from "react-router";
import type { Route } from "./+types/chamado";
import { Conversa } from "~/components/Painel";
import { caminhoConversa } from "~/lib/assistente.server";
import { conferir, exigir } from "~/lib/auth.server";
import { anotar } from "~/lib/equipe.server";
import { apagarChamadoVisitante, chamado, escrever, lerMensagens, mudarChamado } from "~/lib/conversa.server";
import { avisarCliente, emailLigado } from "~/lib/email.server";
import { CHAMADO } from "~/lib/pedidos";
import { absoluteUrl } from "~/lib/site";

async function pegar(id: string) {
  const h = await chamado(Number(id) || 0);
  if (!h) throw resposta(null, { status: 404 });
  return h;
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { nome, acessos } = await exigir(request, "chamados");
  const h = await pegar(params.id);
  return { h, nome, pedidos: acessos.includes("pedidos"), apaga: acessos.includes("apagar"), mensagens: await lerMensagens({ chamado: h.id }, "agencia"), link: h.clienteId ? "" : absoluteUrl(caminhoConversa(h.id)), email: emailLigado() };
}

export async function action({ request, params }: Route.ActionArgs) {
  const eu = await exigir(request, "chamados");
  const h = await pegar(params.id);
  const f = await request.formData();
  if (f.get("acao") === "resolver") {
    await mudarChamado(h.id, "resolvido");
    await anotar(eu, `Resolveu o chamado "${h.assunto}"`, `/admin/chamados/${h.id}`);
    return { erro: null };
  }
  if (f.get("acao") === "apagar" && !h.clienteId) {
    conferir(eu, "apagar");
    await apagarChamadoVisitante(h.id);
    await anotar(eu, `Apagou a conversa "${h.assunto}"`);
    return redirect("/admin/chamados");
  }
  const texto = String(f.get("texto") ?? "");
  const erro = await escrever({ chamado: h.id }, "agencia", texto, eu.nome);
  if (erro) return resposta({ erro }, { status: 400 });
  void avisarCliente(h.email, `Resposta no chamado "${h.assunto}"`, texto, h.clienteId ? `/cliente/ajuda/${h.id}` : caminhoConversa(h.id));
  return { erro: null };
}

export default function ChamadoAdmin({ loaderData }: Route.ComponentProps) {
  const { h, nome, pedidos, apaga, mensagens, link, email } = loaderData;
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
        {h.briefingId && pedidos && (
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
      {!h.clienteId && (
        <div className="mb-10 grid gap-3 border-l-8 border-verde bg-menta p-5">
          <p>
            <strong>{h.cliente} escreveu sem entrar em uma conta</strong> e informou o e-mail{" "}
            <a href={`mailto:${h.email}`} className="ligacao break-all">
              {h.email}
            </a>
            . O site não confirmou quem é: não mande por aqui link de senha, link de acesso nem dados de pedidos. Envie esses links só para o contato do cadastro do cliente.
          </p>
          {!email && (
            <label>
              <span className="mb-1.5 block">A pessoa lê a sua resposta neste endereço. Como os avisos por e-mail estão desligados, você pode mandar para ela:</span>
              <input readOnly value={link} className="entrada" onFocus={(e) => e.target.select()} />
            </label>
          )}
        </div>
      )}
      {h.conversa && (
        <details className="duvida mb-10">
          <summary>Conversa com o assistente antes do chamado</summary>
          <p className="max-w-[42rem] pb-6 break-words whitespace-pre-line text-cinza">{h.conversa}</p>
        </details>
      )}
      <Conversa mensagens={mensagens} eu="agencia" meuNome={nome} outro={h.cliente} vazio="" rotulo="Responder" />
      {!h.clienteId && apaga && (
        <Form method="post" className="mt-12" onSubmit={(e) => !confirm("Apagar esta conversa? Ela some também para a pessoa.") && e.preventDefault()}>
          <button name="acao" value="apagar" className="py-2 font-semibold text-erro underline underline-offset-4">
            Apagar esta conversa
          </button>
        </Form>
      )}
    </div>
  );
}
