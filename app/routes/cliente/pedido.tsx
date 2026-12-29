// Um pedido na área do cliente: situação, protótipo, recados, histórico e respostas do briefing.
import { randomBytes } from "node:crypto";
import { useState } from "react";
import { data as resposta, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/pedido";
import { LinhaCobranca, ResumoProposta } from "~/components/Contratacao";
import { PainelEstimativa } from "~/components/Estimativa";
import { Andamento, Aviso, Campo, Conversa, Historico } from "~/components/Painel";
import { arquivosDo, ENVIO_GRANDE, lerFormulario } from "~/lib/arquivos.server";
import { resumo } from "~/lib/briefing";
import { exigirCliente } from "~/lib/cliente.server";
import { aprovarPrototipo, cobrancasDoPedido, contratoDe, lerContratacao, propostaAtual, responderProposta } from "~/lib/contratacao.server";
import { validadeLegivel, type Proposta } from "~/lib/contrato";
import { escrever, eventosDe, idDoPedido, lerMensagens, mudarSituacao, resumoMensagem } from "~/lib/conversa.server";
import { depoimentoDo, gravarDepoimento, retirarDepoimento, type Depoimento } from "~/lib/depoimentos.server";
import { avisarAgencia } from "~/lib/email.server";
import { desistirExtra, extrasDoPedido, listarExtras, pedirExtra, type Extra, type ExtraPedido } from "~/lib/extras.server";
import { hoje, parcelas } from "~/lib/financeiro";
import { marcacoesDo } from "~/lib/marcacoes.server";
import { conferindoTudo, situacaoDoCliente } from "~/lib/pedidos";
import { reais } from "~/lib/precos";
import { siteDoPedido } from "~/lib/sites.server";
import { pegarBriefing } from "~/lib/store.server";

async function meuPedido(request: Request, protocolo: string) {
  const c = await exigirCliente(request);
  const id = await idDoPedido(protocolo, c.id);
  if (!id) throw resposta(null, { status: 404 });
  return id;
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const id = await meuPedido(request, params.protocolo);
  const [b, eventos, mensagens, proposta, contrato, cobrancas, ajustes, site, pedidos, depoimento, marcacoes] = await Promise.all([pegarBriefing(id), eventosDe(id), lerMensagens({ briefing: id }, "cliente"), propostaAtual(id), contratoDe(id), cobrancasDoPedido(id), lerContratacao(), siteDoPedido(id), extrasDoPedido(id), depoimentoDo(id), marcacoesDo(id)]);
  if (!b) throw resposta(null, { status: 404 });
  // Só o que é do cliente: as anotações da agência e a origem da visita não saem do servidor.
  return {
    proposta: proposta?.status === "recusada" ? null : proposta,
    vencida: proposta?.status === "enviada" && proposta.validade < hoje(),
    // O motivo escrito pela agência não sai do painel.
    site: site ? { ligado: site.ligado, endereco: site.endereco, porAtraso: site.modo === "auto" && site.atrasado } : null,
    assinado: Boolean(contrato),
    extras: contrato && b.status !== "cancelado" ? await listarExtras(true) : [],
    pedidos,
    // Código que impede dois cliques de gerarem duas cobranças.
    codigo: randomBytes(8).toString("hex"),
    depoimento: b.status === "concluido" ? { nome: depoimento?.nome ?? b.nome, negocio: depoimento?.negocio ?? b.empresa, feito: depoimento } : null,
    // Comentários escritos no protótipo que o cliente ainda não enviou.
    porEnviar: marcacoes.filter((m) => !m.enviada).length,
    contratoLiberado: ajustes.liberado,
    cobrancas: cobrancas.filter((c) => c.status !== "cancelada"),
    protocolo: b.protocolo, empresa: b.empresa, status: b.status, tipo: b.tipo, plano: b.plano, prototipo: b.prototipo, estimativa: b.estimativa, existente: Boolean(b.origem.existente), criadoEm: b.criadoEm, grupos: resumo(b.respostas), eventos, mensagens,
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  const id = await meuPedido(request, params.protocolo);
  const f = await lerFormulario(request);
  if (!f) return resposta({ erro: ENVIO_GRANDE, acao: "escrever" }, { status: 413 });
  const b = (await pegarBriefing(id))!;
  const texto = String(f.get("texto") ?? "").trim();
  const painel = `/admin/briefing/${id}`;
  const falha = (erro: string) => resposta({ erro, acao }, { status: 400 });
  const acao = String(f.get("acao"));

  if (acao === "escrever") {
    const arquivos = arquivosDo(f);
    const erro = await escrever({ briefing: id }, "cliente", texto, "", arquivos);
    if (erro) return falha(erro);
    void avisarAgencia(`Recado novo no pedido ${params.protocolo}`, resumoMensagem(texto, arquivos.length), painel, "recados", b.responsavel);
    return { erro: null, acao };
  }
  if (acao === "extra") {
    const r = await pedirExtra(id, Number(f.get("extra")) || 0, Number(f.get("valor")) || 0, texto, String(f.get("codigo") ?? ""));
    if ("erro" in r) return falha(r.erro);
    void avisarAgencia(`Extra pedido: ${r.nome}`, `${b.empresa}, pedido ${b.protocolo}. ${texto}`, `${painel}/contratacao`, "financeiro");
    return redirect(`/cliente/financeiro/${r.cobrancaId}`);
  }
  if (acao === "desistir") return (await desistirExtra(id, Number(f.get("id")) || 0)) ? { erro: null, acao: "extra" } : resposta({ erro: "Este extra já está em pagamento. Para desistir, escreva nos recados.", acao: "extra" }, { status: 400 });
  if (acao === "depoimento") {
    if (b.status !== "concluido") return falha("O depoimento abre quando o projeto é concluído.");
    const s = (k: string, max: number) => String(f.get(k) ?? "").trim().replace(/\s+/g, " ").slice(0, max);
    const d = { nome: s("nome", 120), negocio: s("negocio", 160), texto: texto.slice(0, 800), autoriza: f.get("autoriza") === "on" };
    if (!d.texto) return falha("Escreva o seu depoimento.");
    if (!d.nome) return falha("Escreva o nome que aparece junto.");
    await gravarDepoimento(id, d);
    void avisarAgencia(`Depoimento de ${d.nome}`, d.texto, "/admin/depoimentos", "clientes");
    return { erro: null, acao };
  }
  if (acao === "retirar") {
    await retirarDepoimento(id);
    return { erro: null, acao: "depoimento" };
  }
  if (acao === "aceitar" || acao === "mudar") {
    const aceita = acao === "aceitar";
    if (!aceita && !texto) return falha("Escreva o que você quer mudar na proposta.");
    if (texto.length > 4000) return falha("O texto passou de 4000 caracteres. Encurte e envie de novo.");
    const erro = await responderProposta(id, Number(f.get("proposta")) || 0, aceita, texto);
    // Sem código de erro: a tela busca a proposta atual.
    if (erro) return { erro, acao };
    void avisarAgencia(`${aceita ? "Proposta aceita" : "Mudança na proposta"}: ${params.protocolo}`, texto || "O cliente aceitou a proposta.", `${painel}/contratacao`, "propostas", b.responsavel);
    return { erro: null, acao };
  }
  if (acao === "aprovar" || acao === "ajustes") {
    const aprovou = acao === "aprovar";
    if (!aprovou && !texto) return falha("Escreva o que precisa mudar.");
    if (texto.length > 4000) return falha("O texto passou de 4000 caracteres. Encurte e envie de novo.");
    // Só vale se o protótipo ainda estiver esperando resposta (evita dois cliques ou tela antiga).
    const valeu = aprovou ? await aprovarPrototipo(id, texto) : await mudarSituacao(id, "ajustes", "cliente", texto, "feedback");
    if (!valeu) return { erro: "Este protótipo já foi respondido.", acao };
    void avisarAgencia(`${aprovou ? "Protótipo aprovado" : "Pedido de ajustes"}: ${params.protocolo}`, texto || "O cliente aprovou o protótipo.", painel, "desenvolver", b.responsavel);
    return { erro: null, acao };
  }
  throw resposta(null, { status: 400 });
}

function TelaProposta({ p, vencida, erro }: { p: Proposta; vencida: boolean; erro?: string | null }) {
  const [mudar, setMudar] = useState(false);
  const ocupado = useNavigation().state !== "idle";
  return (
    <section className="bg-verde p-[clamp(1.5rem,3vw,2.5rem)]">
      <h2 className="t3">Proposta</h2>
      <p className="mt-2 mb-7">{vencida ? `Esta proposta venceu em ${validadeLegivel(p)}. Peça uma nova nos recados.` : `Vale até ${validadeLegivel(p)}. Aceitar não gera cobrança: o próximo passo é ler e assinar o termo de trabalho.`}</p>
      <ResumoProposta p={p} />
      {!vencida && !mudar && (
        <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4 border-t-2 border-preto pt-6">
          <Form method="post">
            <input type="hidden" name="proposta" value={p.id} />
            <button name="acao" value="aceitar" className="btn btn-preto ml-1" disabled={ocupado}>
              Aceitar a proposta
            </button>
          </Form>
          <button type="button" className="py-2 font-semibold underline underline-offset-4" onClick={() => setMudar(true)}>
            Pedir mudanças
          </button>
        </div>
      )}
      {!vencida && mudar && (
        <Form method="post" className="mt-8 grid gap-4 border-t-2 border-preto pt-6">
          <input type="hidden" name="proposta" value={p.id} />
          <label>
            <span className="mb-2 block font-semibold">O que você quer mudar?</span>
            <textarea name="texto" required autoFocus maxLength={4000} rows={5} className="entrada" placeholder="Ex.: tirar o blog e ver quanto fica" />
          </label>
          <div className="flex flex-wrap items-center gap-7">
            <button name="acao" value="mudar" className="btn btn-preto ml-1" disabled={ocupado}>
              Enviar pedido
            </button>
            <button type="button" className="py-2 font-semibold underline underline-offset-4" onClick={() => setMudar(false)}>
              Voltar
            </button>
          </div>
        </Form>
      )}
      <Aviso erro={erro} />
    </section>
  );
}

function Extras({ extras, pedidos, codigo, erro }: { extras: Extra[]; pedidos: ExtraPedido[]; codigo: string; erro?: string | null }) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <section className="border-t-2 border-preto pt-5">
      <h2 className="t3">Extras</h2>
      {extras.length > 0 && <p className="mt-2 text-cinza">Para somar ao seu projeto. O trabalho começa quando o pagamento é confirmado.</p>}
      {pedidos.length > 0 && (
        <ul className="mt-5 grid gap-3">
          {pedidos.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 bg-menta p-4">
              <span className="min-w-0">
                <span className="block font-semibold break-words">{x.nome}</span>
                {x.feitoEm ? "Pronto" : x.status === "paga" ? "Pago, estamos fazendo" : x.informado ? "Conferindo o pagamento" : `Falta pagar ${reais(x.valor)}`}
              </span>
              {x.status === "aberta" && !x.informado && (
                <Form method="post" onSubmit={(e) => !confirm(`Desistir de "${x.nome}"? A cobrança é cancelada.`) && e.preventDefault()}>
                  <input type="hidden" name="id" value={x.id} />
                  <button name="acao" value="desistir" className="py-2 font-semibold underline underline-offset-4" disabled={ocupado}>
                    Desistir
                  </button>
                </Form>
              )}
            </li>
          ))}
        </ul>
      )}
      <Aviso erro={erro} />
      <div className="mt-5">
        {extras.map((e) => (
          <details key={e.id} className="duvida">
            <summary>
              {e.nome}, {reais(e.valor)}
            </summary>
            <div className="pb-6">
              {e.descricao && <p className="mb-5 max-w-[42rem] whitespace-pre-line">{e.descricao}</p>}
              <Form method="post" className="grid max-w-[42rem] gap-4" onSubmit={(ev) => !confirm(`Pedir "${e.nome}"? Uma cobrança de ${reais(e.valor)} é gerada agora.`) && ev.preventDefault()}>
                <input type="hidden" name="extra" value={e.id} />
                <input type="hidden" name="valor" value={e.valor} />
                <input type="hidden" name="codigo" value={codigo} />
                <label>
                  <span className="mb-2 block font-semibold">Detalhes (opcional)</span>
                  <textarea name="texto" maxLength={2000} rows={2} className="entrada !min-h-20" />
                </label>
                <button name="acao" value="extra" className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
                  Quero este
                </button>
              </Form>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function Depoer({ d, erro }: { d: { nome: string; negocio: string; feito: Depoimento | null }; erro?: string | null }) {
  const [editar, setEditar] = useState(false);
  const ocupado = useNavigation().state !== "idle";
  const { feito } = d;
  if (feito && !editar)
    return (
      <section className="bg-menta p-[clamp(1.5rem,3vw,2.5rem)]">
        <h2 className="t3">Obrigado pelo depoimento</h2>
        <p className="mt-3 break-words whitespace-pre-line">{feito.texto}</p>
        <p className="mt-3 text-cinza">{feito.publicado ? "Está publicado no nosso site." : feito.autoriza ? "Você autorizou a publicação no nosso site." : "Só a agência lê."}</p>
        <div className="mt-4 flex flex-wrap gap-x-7 gap-y-2">
          <button type="button" className="py-2 font-semibold underline underline-offset-4" onClick={() => setEditar(true)}>
            Mudar o texto
          </button>
          {feito.autoriza && (
            <Form method="post">
              <button name="acao" value="retirar" className="py-2 font-semibold underline underline-offset-4" disabled={ocupado}>
                Não quero mais que apareça no site
              </button>
            </Form>
          )}
        </div>
      </section>
    );
  return (
    <section className="bg-verde p-[clamp(1.5rem,3vw,2.5rem)]">
      <h2 className="t3">Como foi trabalhar com a gente?</h2>
      <Form method="post" className="mt-6 grid gap-5 sm:grid-cols-2" onSubmit={() => setEditar(false)}>
        <label className="sm:col-span-2">
          <span className="mb-2 block font-semibold">Seu depoimento</span>
          <textarea name="texto" required maxLength={800} rows={4} defaultValue={feito?.texto} className="entrada" />
        </label>
        <Campo rotulo="Seu nome" name="nome" required maxLength={120} defaultValue={d.nome} />
        <Campo rotulo="Negócio" name="negocio" maxLength={160} defaultValue={d.negocio} />
        <label className="flex gap-3 sm:col-span-2">
          <input type="checkbox" name="autoriza" defaultChecked={feito?.autoriza} className="mt-1 h-5 w-5 shrink-0 accent-preto" />
          <span>Autorizo a Mídia Kest a publicar este texto no site, com o nome e o negócio acima. Posso mudar de ideia quando quiser.</span>
        </label>
        <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
          <button name="acao" value="depoimento" className="btn btn-preto ml-1" disabled={ocupado}>
            Enviar depoimento
          </button>
          <Aviso erro={erro} />
        </div>
      </Form>
    </section>
  );
}

function Prototipo({ url, protocolo, espera, porEnviar, parcela, erro }: { url: string; protocolo: string; espera: boolean; porEnviar: number; parcela: number; erro?: string | null }) {
  const [ajustes, setAjustes] = useState(false);
  const ocupado = useNavigation().state !== "idle";
  return (
    <section className={espera ? "bg-verde p-[clamp(1.5rem,3vw,2.5rem)]" : "border-t-2 border-preto pt-5"}>
      <h2 className="t3">Protótipo</h2>
      <p className="mt-2">{espera ? "Abra no computador e no celular. Para pedir mudanças, toque no ponto do site e escreva ali mesmo. Se estiver tudo certo, aprove." : "Esta é a última versão que enviamos."}</p>
      {espera && porEnviar > 0 && (
        <p className="mt-5 bg-white p-4 font-semibold">
          {porEnviar === 1 ? "Você escreveu 1 comentário e ainda não enviou." : `Você escreveu ${porEnviar} comentários e ainda não enviou.`} Toque em "Abrir e comentar" e depois em "Enviar".
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3">
        {espera && (
          <Link to={`/cliente/pedido/${protocolo}/revisar`} className="btn btn-preto ml-1">
            Abrir e comentar
          </Link>
        )}
        <a href={url} target="_blank" rel="noreferrer" className={espera ? "py-2 font-semibold underline underline-offset-4" : "btn ml-1"}>
          {espera ? "Abrir só o site" : "Abrir o protótipo"}
        </a>
      </div>
      {espera && !ajustes && (
        <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-4 border-t-2 border-preto pt-6">
          <Form method="post" onSubmit={(e) => !confirm(`Aprovar este protótipo? ${porEnviar ? "Os comentários que você não enviou não serão feitos. " : ""}${parcela ? `A segunda parcela, de ${reais(parcela)}, é gerada agora.` : "O projeto segue para a entrega."}`) && e.preventDefault()}>
            <button name="acao" value="aprovar" className="btn btn-linha ml-1" disabled={ocupado}>
              Aprovar
            </button>
          </Form>
          <button type="button" className="py-2 font-semibold underline underline-offset-4" onClick={() => setAjustes(true)}>
            Pedir ajustes por texto
          </button>
        </div>
      )}
      {espera && ajustes && (
        <Form method="post" className="mt-7 grid gap-4 border-t-2 border-preto pt-6">
          <label>
            <span className="mb-2 block font-semibold">O que precisa mudar?</span>
            <textarea name="texto" required autoFocus maxLength={4000} rows={5} className="entrada" placeholder="Ex.: na página inicial, trocar a foto e aumentar o telefone" />
          </label>
          <div className="flex flex-wrap items-center gap-7">
            <button name="acao" value="ajustes" className="btn btn-preto ml-1" disabled={ocupado}>
              Enviar ajustes
            </button>
            <button type="button" className="py-2 font-semibold underline underline-offset-4" onClick={() => setAjustes(false)}>
              Cancelar
            </button>
          </div>
        </Form>
      )}
      <Aviso erro={erro} />
    </section>
  );
}

/** No celular vem antes de tudo; no computador, fica ao lado. */
const NoAr = ({ endereco, protocolo, className }: { endereco: string; protocolo: string; className: string }) => (
  <section className={`grid justify-items-start gap-1 border-t-2 border-preto pt-5 ${className}`}>
    <h2 className="t3 mb-1">Seu site está no ar</h2>
    {endereco && (
      <a href={endereco} target="_blank" rel="noreferrer" className="ligacao py-2 break-all">
        {endereco.replace(/^https:\/\/|\/$/g, "")}
      </a>
    )}
    <Link to={`/cliente/pedido/${protocolo}/relatorio`} className="ligacao py-2">
      Ver o relatório do mês
    </Link>
  </section>
);

export default function Pedido({ loaderData, actionData }: Route.ComponentProps) {
  const p = loaderData;
  const erro = (...acoes: string[]) => (actionData && acoes.includes(actionData.acao) ? actionData.erro : null);
  const pagar = p.cobrancas.filter((c) => c.status === "aberta");
  const s = situacaoDoCliente(p.status, { conferindo: conferindoTudo(pagar), semTermo: !p.contratoLiberado });
  const decidir = p.status === "proposta" && p.proposta?.status === "enviada";
  return (
    <>
      <section className="escuro border-t border-grafite">
        <div className="caixa py-[clamp(2rem,5vw,4rem)]">
          <Link to="/cliente" className="ligacao -my-2.5 inline-block py-2.5">
            Todos os pedidos
          </Link>
          <p className="mt-8 text-nevoa">
            {p.empresa}, protocolo {p.protocolo}
          </p>
          <h1 className="t2 mt-2 max-w-[18ch] break-words">{p.existente && p.site && p.status === "concluido" ? (p.site.ligado ? "Site no ar" : "Site fora do ar") : s.l}</h1>
          <p className="lide mt-4 mb-10 text-nevoa">{p.existente && p.status === "concluido" ? "Este site já está com a gente. Se precisar de algo, escreva nos recados ou abra um chamado em Ajuda." : s.txt}</p>
          {!p.existente && <Andamento status={p.status} />}
        </div>
      </section>
      <div className="caixa grid gap-14 py-14 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid min-w-0 content-start gap-14">
          {p.site?.ligado && <NoAr endereco={p.site.endereco} protocolo={p.protocolo} className="lg:hidden" />}
          {p.site && !p.site.ligado && (
            <section className="border-2 border-erro p-[clamp(1.5rem,3vw,2.5rem)]">
              <h2 className="t3">Seu site está fora do ar</h2>
              <p className="mt-2">{p.site.porAtraso ? "A mensalidade passou do prazo. Depois do pagamento, o site volta sozinho." : "Se tiver dúvida, escreva nos recados abaixo."}</p>
              {p.site.porAtraso && (
                <Link to="/cliente/financeiro" className="btn btn-preto mt-5 ml-1">
                  Ver o que pagar
                </Link>
              )}
            </section>
          )}
          {p.depoimento && !p.existente && <Depoer d={p.depoimento} erro={erro("depoimento")} />}
          {decidir && <TelaProposta key={p.proposta!.id} p={p.proposta!} vencida={p.vencida} erro={erro("aceitar", "mudar")} />}
          {p.status === "assinatura" && !p.assinado && (
            <section className={`p-[clamp(1.5rem,3vw,2.5rem)] ${p.contratoLiberado ? "bg-verde" : "bg-menta"}`}>
              <h2 className="t3">Termo de trabalho</h2>
              <p className="mt-2">{p.contratoLiberado ? "Ele explica como trabalhamos. Leia com calma e assine por aqui mesmo. Você vai precisar do CPF ou CNPJ e da senha da sua conta." : "Você aceitou a proposta. Estamos preparando o termo de trabalho, e ele aparece aqui quando estiver pronto."}</p>
              {p.contratoLiberado && (
                <Link to={`/cliente/pedido/${p.protocolo}/termo`} className="btn btn-preto mt-5 ml-1">
                  Ler e assinar
                </Link>
              )}
            </section>
          )}
          {pagar.length > 0 && (
            <section>
              <h2 className="t3 mb-4">Para pagar</h2>
              <ul className="border-t-2 border-preto">
                {pagar.map((c) => (
                  <LinhaCobranca key={c.id} c={c}>
                    <Link to={`/cliente/financeiro/${c.id}`} className={c.informadoEm ? "ligacao justify-self-start" : "btn btn-preto mx-1 justify-self-start"}>
                      {c.informadoEm ? "Ver os dados" : "Pagar"}
                    </Link>
                  </LinhaCobranca>
                ))}
              </ul>
            </section>
          )}
          {p.prototipo && p.status !== "concluido" && <Prototipo url={p.prototipo} protocolo={p.protocolo} espera={p.status === "feedback"} porEnviar={p.porEnviar} parcela={p.assinado && p.proposta ? parcelas(p.proposta.valor)[1] : 0} erro={erro("aprovar", "ajustes")} />}
          {(p.extras.length > 0 || p.pedidos.length > 0) && <Extras extras={p.extras} pedidos={p.pedidos} codigo={p.codigo} erro={erro("extra")} />}
          <section>
            <h2 className="t3 mb-5">Recados</h2>
            <Conversa anexos mensagens={p.mensagens} eu="cliente" outro="Mídia Kest" vazio={`Nenhum recado ainda. Use este espaço para tirar dúvidas sobre o ${p.existente ? "site" : "pedido"}.`} />
          </section>
          {p.depoimento && p.existente && <Depoer d={p.depoimento} erro={erro("depoimento")} />}
        </div>
        <aside className="grid min-w-0 content-start gap-12">
          {p.site?.ligado && <NoAr endereco={p.site.endereco} protocolo={p.protocolo} className="max-lg:hidden" />}
          <section>
            <h2 className="t3 mb-5">Histórico</h2>
            <Historico eventos={p.eventos} criadoEm={p.criadoEm} briefing={!p.existente} />
          </section>
          {p.proposta?.status === "aceita" && (
            <section className="grid justify-items-start gap-3 border-t-2 border-preto pt-5">
              <h2 className="t3">Contratação</h2>
              {p.assinado && (
                <Link to={`/cliente/pedido/${p.protocolo}/termo`} className="ligacao">
                  Ver o termo assinado
                </Link>
              )}
              <details className="w-full">
                <summary className="py-2 font-semibold">Ver a proposta aceita</summary>
                <div className="mt-5">
                  <ResumoProposta p={p.proposta} />
                </div>
              </details>
            </section>
          )}
          {p.estimativa && !p.proposta && (
            <div className="escuro p-6">
              <PainelEstimativa e={p.estimativa} tipo={p.tipo} plano={p.plano} detalhes explicar titulo="O orçamento do seu briefing" nota="Valor calculado no dia do envio. A proposta confirma o valor depois que a gente lê o seu pedido." />
            </div>
          )}
          {!p.existente && <details className="border-t-2 border-preto pt-4">
            <summary className="py-2 font-semibold">Ver as respostas do briefing</summary>
            {p.grupos.map((g) => (
              <dl key={g.id} className="mt-5 grid gap-3">
                {g.itens.map((i) => (
                  <div key={i.id}>
                    <dt className="text-[0.95rem] text-cinza">{i.label}</dt>
                    <dd className="break-words whitespace-pre-line">{i.valor}</dd>
                  </div>
                ))}
              </dl>
            ))}
          </details>}
        </aside>
      </div>
    </>
  );
}
