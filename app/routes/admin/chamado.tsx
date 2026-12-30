// Um chamado no painel: conversa, notas internas e a passagem para outra pessoa da equipe.
import { data as resposta, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/chamado";
import { Copiar } from "~/components/Contratacao";
import { pedeAntes } from "~/components/Pergunta";
import { Aviso, Conversa, Voltar } from "~/components/Painel";
import { arquivosDo, ENVIO_GRANDE, lerFormulario } from "~/lib/arquivos.server";
import { caminhoConversa } from "~/lib/assistente.server";
import { conferir, exigir, numeroDe } from "~/lib/auth.server";
import { anotar, colegas } from "~/lib/equipe.server";
import { anotarChamado, apagarChamadoVisitante, chamado, escrever, lerMensagens, mudarChamado, notasDo, passarChamado, resumoMensagem } from "~/lib/conversa.server";
import { avisarCliente, avisarPessoa, emailLigado } from "~/lib/email.server";
import { CHAMADO, TEXTO_MAX } from "~/lib/pedidos";
import { respostasPara } from "~/lib/respostas.server";
import { absoluteUrl } from "~/lib/site";

/** Abre para quem cuida dos chamados e para a pessoa que recebeu este. */
async function pegar(request: Request, id: string) {
  const eu = await exigir(request);
  const h = await chamado(Number(id) || 0);
  const geral = eu.acessos.includes("chamados");
  if (!geral && h?.responsavel !== numeroDe(eu)) throw resposta(null, { status: 403 });
  if (!h) throw resposta(null, { status: 404 });
  return { eu, h, geral };
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { eu, h, geral } = await pegar(request, params.id);
  const { nome, acessos } = eu;
  const [equipe, notas, respostas] = await Promise.all([colegas(), notasDo(h.id), respostasPara({ nome: h.cliente, empresa: h.empresa, protocolo: h.protocolo })]);
  return {
    // O contato só aparece para quem cuida dos chamados.
    h: { ...h, email: geral ? h.email : "" }, nome, geral, notas, respostas, equipe: equipe.map((c) => ({ id: c.id, nome: c.nome })), pedidos: acessos.includes("pedidos"), apaga: acessos.includes("apagar"), mensagens: await lerMensagens({ chamado: h.id }, "agencia"), link: h.clienteId || !geral ? "" : absoluteUrl(caminhoConversa(h.id)), email: emailLigado(),
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  const { eu, h } = await pegar(request, params.id);
  const aqui = `/admin/chamados/${h.id}`;
  const doCliente = h.clienteId ? `/cliente/ajuda/${h.id}` : caminhoConversa(h.id);
  const f = await lerFormulario(request);
  if (!f) return resposta({ erro: ENVIO_GRANDE, passar: "", feito: "" }, { status: 413 });
  if (f.get("acao") === "passar") {
    const ruim = (passar: string) => resposta({ erro: null, passar, feito: "" }, { status: 400 });
    const nota = String(f.get("nota") ?? "").trim();
    const v = String(f.get("para") ?? "");
    const para = v === "" ? null : (await colegas()).find((c) => String(c.id) === v);
    if (para === undefined) return ruim("Esta pessoa não está mais na equipe. Escolha outra.");
    if (nota.length > TEXTO_MAX) return ruim(`A nota passou de ${TEXTO_MAX} caracteres.`);
    const mudou = (para?.id ?? null) !== h.responsavel;
    if (!mudou && !nota) return ruim("Escolha outra pessoa ou escreva uma nota.");
    if (nota) await anotarChamado(h.id, eu.nome, nota);
    if (mudou) {
      await passarChamado(h.id, para?.id ?? null);
      await anotar(eu, para ? `Passou o pedido de ajuda "${h.assunto}" para ${para.nome}` : `Deixou o pedido de ajuda "${h.assunto}" sem responsável`, aqui);
    }
    if (para && para.id !== numeroDe(eu)) void avisarPessoa(para.id, mudou ? `Pedido de ajuda com você: ${h.assunto}` : `Nota no pedido de ajuda: ${h.assunto}`, nota || `De ${h.cliente}`, aqui);
    // Quem passou adiante um chamado que só tinha recebido não abre mais esta tela.
    if (mudou && !eu.acessos.includes("chamados") && para?.id !== numeroDe(eu)) return redirect("/admin");
    return resposta({ erro: null, passar: "", feito: mudou ? "Feito" : "Nota salva" });
  }
  if (f.get("acao") === "resolver") {
    await mudarChamado(h.id, "resolvido");
    await anotar(eu, `Resolveu o pedido de ajuda "${h.assunto}"`, aqui);
    void avisarCliente(h, `Pedido de ajuda resolvido: ${h.assunto}`, "Conte como foi o atendimento, com uma nota de 1 a 5. Se ainda precisar, responda e a conversa reabre.", doCliente);
    return resposta({ erro: null, passar: "", feito: "" });
  }
  if (f.get("acao") === "apagar" && !h.clienteId) {
    conferir(eu, "apagar");
    await apagarChamadoVisitante(h.id);
    await anotar(eu, `Apagou a conversa "${h.assunto}"`);
    return redirect("/admin/chamados");
  }
  const texto = String(f.get("texto") ?? "");
  // Quem não tem conta não recebe arquivos: o endereço da conversa pode ser repassado.
  const arquivos = h.clienteId ? arquivosDo(f) : [];
  const erro = await escrever({ chamado: h.id }, "agencia", texto, eu.nome, arquivos);
  if (erro) return resposta({ erro, passar: "", feito: "" }, { status: 400 });
  void avisarCliente(h, `Resposta sobre "${h.assunto}"`, resumoMensagem(texto, arquivos.length), doCliente);
  return resposta({ erro: null, passar: "", feito: "" });
}

export default function ChamadoAdmin({ loaderData, actionData }: Route.ComponentProps) {
  const { h, nome, geral, notas, respostas, equipe, pedidos, apaga, mensagens, link, email } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const cuida = equipe.find((c) => c.id === h.responsavel)?.nome;
  return (
    <div className="max-w-[60rem]">
      <Voltar to="/admin/chamados">Voltar para a Ajuda</Voltar>
      <h1 className="mt-6 text-[clamp(2rem,4vw,3.2rem)] break-words">{h.assunto}</h1>
      <div className="mt-3 mb-10 flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="text-cinza">
          {h.status === "aberto" ? "Esperando você" : CHAMADO[h.status]}, de {h.cliente}
          {cuida && `, com ${cuida}`}
        </p>
        {h.briefingId && pedidos && (
          <Link to={`/admin/briefing/${h.briefingId}`} className="ligacao">
            Pedido de {h.empresa}
          </Link>
        )}
        {h.status !== "resolvido" && (
          <Form method="post" preventScrollReset>
            <button name="acao" value="resolver" className="btn btn-linha btn-p mx-1" disabled={ocupado}>
              Marcar como resolvido
            </button>
          </Form>
        )}
      </div>
      {h.nota && (
        <div className="mb-10 bg-menta p-5">
          <p className="font-semibold">Atendimento avaliado com nota {h.nota} de 5</p>
          {h.notaTexto && <p className="mt-1 break-words whitespace-pre-line">{h.notaTexto}</p>}
        </div>
      )}
      {!h.clienteId && geral && (
        <div className="mb-10 grid gap-3 border-l-8 border-verde bg-menta p-5">
          <p>
            <strong>{h.cliente} escreveu sem entrar em uma conta</strong> e informou o e-mail{" "}
            <a href={`mailto:${h.email}`} className="ligacao break-all">
              {h.email}
            </a>
            . O site não confirmou quem é: não mande por aqui link de senha, link de acesso nem dados de pedidos. Envie esses links só para o contato do cadastro do cliente.
          </p>
          {!email && (
            <Copiar rotulo="Os avisos por e-mail estão desligados. Mande este endereço para a pessoa ler a sua resposta:" texto={link} botao="Copiar endereço" />
          )}
        </div>
      )}
      {h.conversa && (
        <details className="duvida mb-10">
          <summary>Conversa com o assistente antes do pedido</summary>
          <p className="max-w-[42rem] pb-6 break-words whitespace-pre-line text-cinza">{h.conversa}</p>
        </details>
      )}
      <Conversa anexos={h.clienteId !== null} respostas={respostas} notas={notas} mensagens={mensagens} eu="agencia" meuNome={nome} outro={h.cliente} vazio="" rotulo="Responder" />
      <details className="mt-12 border-2 border-preto p-6">
        <summary className="font-semibold">Passar para outra pessoa ou anotar</summary>
        <Form key={`${h.responsavel}-${notas.length}`} method="post" preventScrollReset className="mt-5 grid max-w-[38rem] gap-5">
          <input type="hidden" name="acao" value="passar" />
          <label>
            <span className="mb-2 block font-semibold">Quem cuida</span>
            <select name="para" defaultValue={cuida ? String(h.responsavel) : ""} className="entrada">
              <option value="">Quem atende os pedidos de ajuda</option>
              {equipe.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-2 block font-semibold">Nota para a equipe</span>
            <textarea name="nota" maxLength={TEXTO_MAX} rows={3} className="entrada !min-h-24" placeholder="O cliente não vê" />
          </label>
          <div className="flex flex-wrap items-center gap-5 pl-1">
            <button className="btn btn-preto" disabled={ocupado}>
              Salvar
            </button>
            {!ocupado && <Aviso erro={actionData?.passar} ok={actionData?.feito} />}
          </div>
        </Form>
      </details>
      {!h.clienteId && apaga && (
        <Form method="post" className="mt-12">
          <button name="acao" value="apagar" className="py-2 font-semibold text-erro underline underline-offset-4" onClick={pedeAntes({ titulo: "Apagar esta conversa?", texto: "Ela some também para a pessoa.", sim: "Apagar a conversa" })}>
            Apagar esta conversa
          </button>
        </Form>
      )}
    </div>
  );
}
