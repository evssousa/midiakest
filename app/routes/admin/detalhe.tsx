// Um pedido no painel. A primeira tela mostra o que fazer agora; cada assunto (recados, prévia, histórico...) abre na sua.
import { data as resposta, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/detalhe";
import { Partes, type Parte } from "~/components/AreaCliente";
import { Copiar } from "~/components/Contratacao";
import { CopiarPrompt } from "~/components/CopiarPrompt";
import { Pecas } from "~/components/Pecas";
import { PainelEstimativa } from "~/components/Estimativa";
import { Andamento, Aviso, Campo, Conversa, Historico, Voltar } from "~/components/Painel";
import { pedeAntes } from "~/components/Pergunta";
import { BotaoZap } from "~/components/Zap";
import type { Acesso } from "~/lib/acessos";
import { arquivosDo, ENVIO_GRANDE, lerFormulario } from "~/lib/arquivos.server";
import { conferir, exigir, numeroDe } from "~/lib/auth.server";
import { limpar, resumo } from "~/lib/briefing";
import { linkConvite } from "~/lib/cliente.server";
import { faltamNa, itensDa, marcar } from "~/lib/conferencia";
import { cobrancasDoPedido, contratoDe, faltaPagar, iniciarMensalidade, lerContratacao, propostaAtual, temRegistroFinanceiro } from "~/lib/contratacao.server";
import { enviarPrototipo, escrever, eventosDe, lerMensagens, mudarSituacao, recadosDoCliente, resumoMensagem } from "~/lib/conversa.server";
import { dataHora } from "~/lib/datas";
import { depoimentoDo } from "~/lib/depoimentos.server";
import { avisarCliente, avisarPessoa, emailLigado } from "~/lib/email.server";
import { concluirExtra, extrasDoPedido } from "~/lib/extras.server";
import { anotar, colegas } from "~/lib/equipe.server";
import { ehSituacao, nomeNoPainel, situacao, situacaoDoCliente, SITUACOES, urlPrototipo } from "~/lib/pedidos";
import { marcacoesDo } from "~/lib/marcacoes.server";
import { agora } from "~/lib/passo";
import { calcular } from "~/lib/precos";
import { pecasDoPedido } from "~/lib/pecas";
import { montarPrompt } from "~/lib/prompt";
import { dataCurta, ehData, hoje as dataDeHoje } from "~/lib/financeiro";
import { respostasPara } from "~/lib/respostas.server";
import { absoluteUrl } from "~/lib/site";
import { siteDoPedido } from "~/lib/sites.server";
import { zapAcesso, zapPara, zapSituacao } from "~/lib/zap";
import { apagarBriefing, gravarConferencia, gravarNotas, gravarResponsavel, pegarBriefing, pegarPrecos } from "~/lib/store.server";

async function pedido(id: string) {
  const b = await pegarBriefing(Number(id) || 0);
  if (!b) throw resposta(null, { status: 404 });
  return b;
}

// Perguntas do briefing que só algumas pessoas veem.
const CONTATO = ["whatsapp", "email"];
const DINHEIRO = ["investimento"];
const TELAS = { recados: "Recados", respostas: "Respostas do cliente", projeto: "Arquivos do projeto", previa: "Prévia do site", conferencia: "Conferência da entrega", cliente: "Cliente", cuidado: "Quem cuida e prazo", anotacoes: "Anotações", historico: "Histórico", situacao: "Mudar a situação" } as const;
type Tela = keyof typeof TELAS;
const ehCuidado = (plano: string) => plano !== "entrega";

export async function loader({ request, params }: Route.LoaderArgs) {
  const { nome: meuNome, acessos } = await exigir(request, "pedidos");
  const pode = (a: Acesso) => acessos.includes(a);
  if (params.parte && !Object.hasOwn(TELAS, params.parte)) throw resposta(null, { status: 404 });
  const tela = (params.parte ?? null) as Tela | null;
  if (tela === "situacao" && !pode("situacao") && !pode("apagar")) throw resposta(null, { status: 403 });
  const b = await pedido(params.id);
  const contato = pode("recados") || pode("clientes") || pode("propostas") || pode("financeiro");
  const dinheiro = pode("propostas") || pode("financeiro");
  const oculto = [...(contato ? [] : CONTATO), ...(dinheiro ? [] : DINHEIRO)];
  // Os recados só contam como lidos quando a tela deles abre.
  const mensagens = tela === "recados" ? await lerMensagens({ briefing: b.id }, "agencia", pode("recados")) : [];
  const [novas, cobrancas, termo, eventos, proposta, contrato, registro, site, equipe, extras, marcacoes, depoimento, respostasProntas] = await Promise.all([recadosDoCliente(b.id), cobrancasDoPedido(b.id), lerContratacao(), eventosDe(b.id), propostaAtual(b.id), contratoDe(b.id), temRegistroFinanceiro(b.id), siteDoPedido(b.id), colegas(), extrasDoPedido(b.id), marcacoesDo(b.id), depoimentoDo(b.id), pode("recados") ? respostasPara(b) : []]);
  // Sem orçamento gravado (estava desligado no envio), mostra a conta com a tabela de hoje.
  const hoje = b.estimativa || b.origem.existente ? null : calcular(limpar(b.respostas), await pegarPrecos());
  const contratacao = b.origem.existente ? "Este site já existia antes do painel. Não tem proposta nem termo." : contrato ? "Termo assinado." : proposta ? { enviada: "Proposta enviada, esperando a resposta.", aceita: "Proposta aceita. Falta assinar o termo.", recusada: "O cliente pediu mudanças na proposta.", substituida: "" }[proposta.status] : "Nenhuma proposta enviada.";
  // Só vai para o navegador o que a pessoa pode ver.
  const { id, protocolo, status, nome, empresa, tipo, plano, origem, prototipo, notas, criadoEm, responsavel, prazo } = b;
  const cuidado = ehCuidado(proposta?.plano ?? b.plano);
  const enviadas = marcacoes.filter((m) => m.enviada);
  const feitos = itensDa(cuidado).filter((i) => b.conferencia[i.id]).length;
  const faltamComentarios = enviadas.filter((m) => !m.feita).length;
  const passo = agora(b.status, {
    aqui: `/admin/briefing/${b.id}`, acessos, proposta: proposta?.status ?? null, vencida: proposta?.status === "enviada" && proposta.validade < dataDeHoje(), liberado: termo.liberado,
    conferir: cobrancas.some((c) => c.status === "aberta" && c.informadoEm), comentarios: faltamComentarios, faltam: itensDa(cuidado).length - feitos, semSite: cuidado && !site,
  });
  return {
    tela, passo, novas: pode("recados") ? novas : 0, contato,
    // O lembrete leva ao pedido, que pede a senha. Sem conta, quem leva é o link de acesso.
    zap: contato && b.clienteId ? zapPara(b.whatsapp, zapSituacao(b, b.status, absoluteUrl(`/cliente/pedido/${b.protocolo}`))) : "",
    acessos, meuNome, site: site ?? null, cuidado, respostasProntas,
    equipe: equipe.filter((c) => c.acessos.includes("pedidos")).map((c) => ({ id: c.id, nome: c.nome })), hoje: dataDeHoje(),
    extras: extras.filter((x) => x.status === "paga").map(({ id, nome, detalhes, feitoEm }) => ({ id, nome, detalhes, feitoEm })),
    comentarios: { total: enviadas.length, faltam: faltamComentarios },
    depoimento: depoimento !== null, indicado: b.indicadoPor !== null,
    conferencia: itensDa(cuidado).map((i) => ({ id: i.id, l: i.l, feito: b.conferencia[i.id] ?? null })),
    b: { id, protocolo, status, nome, empresa, tipo, plano, origem, prototipo, notas, criadoEm, responsavel, prazo, email: contato ? b.email : "", temConta: Boolean(b.clienteId) },
    respostas: resumo(b.respostas).map((g) => ({ ...g, itens: g.itens.filter((i) => !oculto.includes(i.id)) })).filter((g) => g.itens.length),
    eventos, mensagens, contratacao, registro, temProposta: Boolean(proposta), estimativa: dinheiro ? (b.estimativa ?? hoje) : null, deHoje: !b.estimativa,
    prompt: pode("desenvolver") && !b.origem.existente ? montarPrompt(b.respostas, protocolo) : "", pecas: pode("desenvolver") && !b.origem.existente ? pecasDoPedido(b.respostas, protocolo) : null, email: emailLigado(),
  };
}

const ACESSO_DA_ACAO: Record<string, Acesso> = { escrever: "recados", situacao: "situacao", responsavel: "situacao", conferencia: "desenvolver", extra: "desenvolver", prototipo: "desenvolver", convite: "clientes", apagar: "apagar" };

export async function action({ request, params }: Route.ActionArgs) {
  const eu = await exigir(request, "pedidos");
  const b = await pedido(params.id);
  const f = await lerFormulario(request);
  if (!f) return resposta({ acao: "escrever", ok: "", erro: ENVIO_GRANDE, link: "", zap: "" }, { status: 413 });
  const acao = String(f.get("acao"));
  if (ACESSO_DA_ACAO[acao]) conferir(eu, ACESSO_DA_ACAO[acao]);
  const aqui = `/admin/briefing/${b.id}`;
  const texto = String(f.get("texto") ?? "").trim().slice(0, 4000);
  const caminho = `/cliente/pedido/${b.protocolo}`;
  const bom = (ok: string, link = "", zap = "") => resposta({ acao, ok, erro: "", link, zap });
  const ruim = (erro: string) => resposta({ acao, ok: "", erro, link: "", zap: "" }, { status: 400 });

  switch (acao) {
    case "escrever": {
      const arquivos = arquivosDo(f);
      const erro = await escrever({ briefing: b.id }, "agencia", texto, eu.nome, arquivos);
      if (erro) return ruim(erro);
      void avisarCliente(b, `Recado novo sobre o pedido ${b.protocolo}`, resumoMensagem(texto, arquivos.length), `${caminho}/recados`);
      return bom("Enviado");
    }
    case "responsavel": {
      const v = String(f.get("responsavel") ?? "");
      const quem = v === "" ? null : (await colegas()).find((c) => String(c.id) === v && c.acessos.includes("pedidos"));
      if (quem === undefined) return ruim("Esta pessoa não pode mais receber pedidos. Escolha outra.");
      const prazo = String(f.get("prazo") ?? "");
      if (prazo && !ehData(prazo)) return ruim("Confira a data.");
      await gravarResponsavel(b.id, quem?.id ?? null, prazo || null);
      if ((quem?.id ?? null) !== b.responsavel) {
        await anotar(eu, quem ? `Passou ${b.empresa} para ${quem.nome}` : `Deixou ${b.empresa} sem responsável`, aqui);
        if (quem && quem.id !== numeroDe(eu)) void avisarPessoa(quem.id, `${b.empresa} está com você`, [nomeNoPainel(b.status), prazo && `prazo ${dataCurta(prazo)}`].filter(Boolean).join(", "), aqui);
      }
      return bom("Salvo");
    }
    case "conferencia": {
      const p = await propostaAtual(b.id);
      const nova = marcar(b.conferencia, f.getAll("item").map(String), eu.nome);
      await gravarConferencia(b.id, nova);
      const faltam = faltamNa(nova, ehCuidado(p?.plano ?? b.plano)).length;
      return bom(faltam ? `Salvo. ${faltam === 1 ? "Falta 1 item." : `Faltam ${faltam} itens.`}` : "Tudo conferido. Volte ao pedido para concluir.");
    }
    case "extra": {
      const x = (await extrasDoPedido(b.id)).find((e) => e.id === Number(f.get("id")));
      if (!x || !(await concluirExtra(b.id, x.id))) return ruim("Este extra já foi marcado ou ainda não está pago.");
      await anotar(eu, `Fez o extra "${x.nome}" de ${b.empresa}`, aqui);
      void avisarCliente(b, `Extra pronto: ${x.nome}`, "Está feito. Abra o pedido para conferir.", caminho);
      return bom("Marcado como feito");
    }
    case "situacao": {
      const s = String(f.get("status"));
      if (!ehSituacao(s)) return ruim("Escolha uma situação.");
      if (s === b.status) return ruim("O pedido já está nesta situação.");
      if (s === "feedback" && !b.prototipo) return ruim("Envie a prévia: a situação muda sozinha.");
      if (s === "proposta" || s === "assinatura") {
        const p = await propostaAtual(b.id);
        if (s === "proposta" && p?.status !== "enviada") return ruim("Envie a proposta: a situação muda sozinha.");
        if (s === "assinatura" && (p?.status !== "aceita" || (await contratoDe(b.id)))) return ruim("Esta situação começa quando o cliente aceita a proposta.");
      }
      if (s === "concluido") {
        const p = await propostaAtual(b.id);
        const faltam = faltamNa(b.conferencia, ehCuidado(p?.plano ?? b.plano)).length;
        if (faltam) return ruim(`Termine a conferência da entrega antes de concluir: ${faltam === 1 ? "falta 1 item" : `faltam ${faltam} itens`}.`);
      }
      const falta = eu.acessos.includes("financeiro") ? null : await faltaPagar(b.id, s);
      if (falta) return ruim(falta);
      await mudarSituacao(b.id, s, "agencia", texto);
      await anotar(eu, `Mudou ${b.empresa} para "${nomeNoPainel(s)}"`, aqui);
      void avisarCliente(b, `Pedido ${b.protocolo}: ${situacaoDoCliente(s).l}`, [situacao(s).txt, s === "concluido" && "Conte como foi trabalhar com a gente: o espaço para o depoimento está no pedido.", texto].filter(Boolean).join("\n\n"), caminho);
      const m = s === "concluido" ? await iniciarMensalidade(b.id) : null;
      return bom(m ? `Situação atualizada. A mensalidade começa em ${dataCurta(`${m.inicio}-${String(m.dia).padStart(2, "0")}`)}.` : "Situação atualizada");
    }
    case "prototipo": {
      const url = urlPrototipo(String(f.get("url") ?? ""));
      if (!url) return ruim("Use um endereço completo, começando com https://");
      const falta = eu.acessos.includes("financeiro") ? null : await faltaPagar(b.id, "feedback");
      if (falta) return ruim(falta);
      await enviarPrototipo(b.id, url, texto);
      await anotar(eu, `Enviou a prévia de ${b.empresa}`, aqui);
      void avisarCliente(b, `A prévia do seu site está pronta: ${b.protocolo}`, [situacao("feedback").txt, texto].filter(Boolean).join("\n\n"), caminho);
      return bom("Prévia enviada");
    }
    case "convite":
      if (b.clienteId) return ruim("Este pedido já tem conta.");
      await anotar(eu, `Gerou o link de acesso do cliente de ${b.empresa}`, aqui);
      {
        const link = absoluteUrl(await linkConvite(b.id));
        return bom("Link criado. Vale 7 dias.", link, zapPara(b.whatsapp, zapAcesso(b, b.status, link)));
      }
    case "notas":
      await gravarNotas(b.id, String(f.get("notas") ?? "").slice(0, 10_000));
      return bom("Salvo");
    case "apagar":
      if (await temRegistroFinanceiro(b.id)) return ruim("Este pedido tem termo assinado ou cobranças e não pode ser apagado.");
      await apagarBriefing(b.id);
      await anotar(eu, `Apagou o pedido ${b.protocolo}, de ${b.empresa}`);
      return redirect("/admin/pedidos");
  }
  throw resposta(null, { status: 400 });
}

const ORIGEM: Record<string, string> = { utm_source: "Rede", utm_medium: "Formato", utm_campaign: "Campanha", utm_content: "Anúncio", referencia: "Site de origem", entrada: "Primeira página" };

type Dados = Route.ComponentProps["loaderData"];
const botaoSalvar = "flex flex-wrap items-center gap-5 pl-1";

/** O que fazer agora, com o botão que resolve. */
function Agora({ d, erro, ok, ocupado }: { d: Dados; erro?: string; ok?: string; ocupado: boolean }) {
  const { b, passo, zap, contato } = d;
  const [principal, ...outros] = passo.botoes;
  const semConta = passo.lembrar && !b.temConta && contato;
  return (
    <section className="escuro mt-8 p-[clamp(1.5rem,4vw,2.75rem)]">
      <h2 className="text-[clamp(1.75rem,3.4vw,2.75rem)] leading-[1.03]">{passo.titulo}</h2>
      <p className="mt-3 max-w-[42rem] text-lg">{passo.texto}</p>
      {semConta && <p className="mt-3 max-w-[42rem] font-semibold text-verde">O cliente ainda não criou a conta. Mande o link de acesso para ele ver o pedido.</p>}
      {(principal || passo.concluir || passo.lembrar) && (
        <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 px-1 max-sm:grid">
          {semConta && d.acessos.includes("clientes") && (
            <Link to={`/admin/briefing/${b.id}/cliente`} className="btn">
              Enviar o link de acesso
            </Link>
          )}
          {passo.concluir && (
            <Form method="post" preventScrollReset className="grid">
              <input type="hidden" name="status" value="concluido" />
              <button name="acao" value="situacao" className="btn" disabled={ocupado} onClick={pedeAntes({ titulo: "Concluir este pedido?", texto: `O cliente recebe o aviso de que o projeto está pronto.${d.cuidado ? " No site cuidado, a mensalidade começa a contar." : ""}`, sim: "Concluir o pedido" })}>
                Concluir o pedido
              </button>
            </Form>
          )}
          {passo.lembrar && zap && (
            <BotaoZap claro endereco={zap}>
              {b.status === "concluido" ? "Avisar pelo WhatsApp" : "Lembrar pelo WhatsApp"}
            </BotaoZap>
          )}
          {principal && (
            <Link to={principal.to} className={`btn ${passo.lembrar ? "btn-linha" : ""}`}>
              {principal.l}
            </Link>
          )}
          {outros.map((o) => (
            <Link key={o.to} to={o.to} className="btn btn-linha">
              {o.l}
            </Link>
          ))}
        </div>
      )}
      <div className="mt-4 empty:hidden">
        <Aviso escuro erro={erro} ok={ok} />
      </div>
      {situacao(b.status).etapa >= 0 && (
        <div className="mt-9">
          <Andamento status={b.status} />
        </div>
      )}
    </section>
  );
}

function assuntos(d: Dados, cuida?: string): Parte[] {
  const { b, site, cuidado, conferencia, comentarios, eventos, contratacao, novas, passo, prompt, pecas, respostas } = d;
  const pode = (a: Acesso) => d.acessos.includes(a);
  const aqui = `/admin/briefing/${b.id}`;
  const marcados = conferencia.filter((i) => i.feito).length;
  const confere = ["desenvolvimento", "feedback", "ajustes", "parcela2", "entrega"].includes(b.status);
  const paraConferir = passo.botoes[0]?.l === "Conferir pagamento";
  const l: (Parte | false)[] = [
    { to: `${aqui}/recados`, l: "Recados", d: novas ? (novas === 1 ? "1 recado novo" : `${novas} recados novos`) : "A conversa com o cliente", destaque: novas > 0 },
    (pode("propostas") || pode("financeiro")) && { to: `${aqui}/contratacao`, l: "Proposta e pagamentos", d: paraConferir ? "Pagamento para conferir" : contratacao, destaque: paraConferir },
    respostas.length > 0 && { to: `${aqui}/respostas`, l: "Respostas do cliente", d: "O que ele pediu no briefing" },
    pode("desenvolver") && !b.origem.existente && { to: `${aqui}/previa`, l: "Prévia do site", d: comentarios.faltam ? (comentarios.faltam === 1 ? "1 comentário para resolver" : `${comentarios.faltam} comentários para resolver`) : b.prototipo ? "Enviada ao cliente" : "Nenhuma enviada ainda", destaque: comentarios.faltam > 0 },
    Boolean(pecas || prompt) && { to: `${aqui}/projeto`, l: "Arquivos do projeto", d: "O que já está pronto para montar o site" },
    (confere || marcados > 0) && { to: `${aqui}/conferencia`, l: "Conferência da entrega", d: `${marcados} de ${conferencia.length} itens conferidos` },
    pode("sites") && Boolean(site || cuidado) && { to: site ? "/admin/sites" : `/admin/sites?parte=ligar&pedido=${b.id}`, l: "Site no painel", d: site ? (site.ligado ? "No ar" : "Fora do ar") : "Ainda não está ligado" },
    { to: `${aqui}/cliente`, l: "Cliente", d: b.temConta ? b.nome : "Ainda não criou a conta" },
    { to: `${aqui}/cuidado`, l: "Quem cuida e prazo", d: [cuida ?? "Ninguém em especial", b.prazo && `até ${dataCurta(b.prazo)}`].filter(Boolean).join(", ") },
    { to: `${aqui}/anotacoes`, l: "Anotações", d: b.notas.trim() ? `${b.notas.trim().slice(0, 60)}${b.notas.trim().length > 60 ? "..." : ""}` : "Só a equipe vê" },
    { to: `${aqui}/historico`, l: "Histórico", d: eventos[0] ? `Última mudança em ${dataHora(eventos[0].criadoEm)}` : "O que já aconteceu" },
    (pode("situacao") || pode("apagar")) && { to: `${aqui}/situacao`, l: pode("situacao") ? "Mudar a situação" : "Apagar o pedido", d: pode("situacao") ? "Pausar, cancelar ou corrigir à mão" : "Só se não tiver termo nem cobrança" },
  ];
  return l.filter((x) => x !== false);
}

export default function Detalhe({ loaderData, actionData }: Route.ComponentProps) {
  const { b, tela, equipe, hoje, extras } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const de = (acao: string) => (!ocupado && actionData?.acao === acao ? { erro: actionData.erro, ok: actionData.ok } : {});
  const cuida = equipe.find((c) => c.id === b.responsavel)?.nome;
  if (tela)
    return (
      <>
        <Voltar to={`/admin/briefing/${b.id}`}>Voltar para o pedido</Voltar>
        <h1 className="t2 mt-5">{TELAS[tela]}</h1>
        <p className="mt-3 mb-9 break-words text-cinza">Pedido de {b.empresa}</p>
        <Assunto key={tela} tela={tela} d={loaderData} retorno={actionData ?? null} de={de} ocupado={ocupado} cuida={cuida} />
      </>
    );
  const s = situacao(b.status);
  const atrasado = s.vez === "agencia" && b.prazo !== "" && b.prazo < hoje;
  const aFazer = extras.filter((x) => !x.feitoEm);
  return (
    <>
      <Voltar to="/admin/pedidos">Voltar para os pedidos</Voltar>
      <h1 className="t2 mt-5 break-words">{b.empresa}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-cinza">
          Protocolo {b.protocolo}, recebido em {dataHora(b.criadoEm)}
        </span>
        {atrasado && <span className="bg-erro px-3 py-1 font-semibold text-white">Atrasado desde {dataCurta(b.prazo)}</span>}
      </p>
      <Agora d={loaderData} ocupado={ocupado} {...de("situacao")} />
      {extras.length > 0 && (
        <section className={`mt-5 p-6 ${aFazer.length ? "bg-verde" : "bg-menta"}`}>
          <h2 className="t3">{aFazer.length ? "Extras pagos, para fazer" : "Extras feitos"}</h2>
          <ul className="mt-4 grid gap-4">
            {extras.map((x) => (
              <li key={x.id} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{x.nome}</p>
                  {x.detalhes && <p className="break-words whitespace-pre-line">{x.detalhes}</p>}
                  {x.feitoEm && <p className="text-[0.95rem]">Feito em {dataHora(x.feitoEm)}</p>}
                </div>
                {!x.feitoEm && loaderData.acessos.includes("desenvolver") && (
                  <Form method="post" preventScrollReset>
                    <input type="hidden" name="id" value={x.id} />
                    <button name="acao" value="extra" className="btn btn-preto btn-p mx-1" disabled={ocupado}>
                      Marcar como feito
                    </button>
                  </Form>
                )}
              </li>
            ))}
          </ul>
          <Aviso {...de("extra")} />
        </section>
      )}
      <section className="mt-10">
        <h2 className="t3 mb-5">Tudo deste pedido</h2>
        <Partes largo itens={assuntos(loaderData, cuida)} />
      </section>
    </>
  );
}

interface AssuntoProps {
  tela: Tela;
  d: Dados;
  retorno: { link: string; zap: string } | null;
  de: (acao: string) => { erro?: string; ok?: string };
  ocupado: boolean;
  cuida?: string;
}
function Assunto({ tela, d, retorno, de, ocupado, cuida }: AssuntoProps) {
  const { b, equipe, comentarios, depoimento, indicado, conferencia, respostasProntas, eventos, mensagens, registro, estimativa, deHoje, prompt, pecas, email, respostas, meuNome, zap } = d;
  const pode = (a: Acesso) => d.acessos.includes(a);
  const aqui = `/admin/briefing/${b.id}`;
  const origem = Object.entries(b.origem).filter(([k, v]) => v && k !== "existente");
  switch (tela) {
    case "recados":
      return (
        <div className="max-w-[60rem]">
          {!b.temConta && <p className="mb-6 border-l-8 border-verde bg-menta p-4">O cliente ainda não criou a conta, então não vê os recados. {pode("clientes") && <Link to={`${aqui}/cliente`} className="ligacao">Enviar o link de acesso</Link>}</p>}
          <Conversa anexos respostas={respostasProntas} mensagens={mensagens} eu="agencia" meuNome={meuNome} leitura={!pode("recados")} outro={b.nome} vazio="Nenhum recado ainda." />
        </div>
      );
    case "respostas":
      return (
        <div className="grid gap-12 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="grid content-start gap-8">
            {respostas.map((g) => (
              <section key={g.id} className="border-t-2 border-preto pt-5">
                <h2 className="t3">{g.titulo}</h2>
                <dl className="mt-4 grid gap-4">
                  {g.itens.map((i) => (
                    <div key={i.id}>
                      <dt className="text-[0.95rem] text-cinza">{i.label}</dt>
                      <dd className="font-medium break-words whitespace-pre-line">{i.valor}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          {estimativa && (
            <div className="escuro self-start p-6">
              <PainelEstimativa
                e={estimativa}
                tipo={b.tipo}
                plano={b.plano}
                detalhes
                titulo={deHoje ? "Valor pela tabela de hoje" : "O que o cliente viu"}
                nota={deHoje ? "O cliente não viu este valor: o briefing não mostrou preço quando ele enviou." : "Valor calculado no envio. Mudar a tabela não altera este."}
              />
            </div>
          )}
        </div>
      );
    case "projeto":
      return (
        <div className="grid max-w-[70rem] items-start gap-6 lg:grid-cols-2">
          {pecas && <Pecas p={pecas} />}
          {prompt && <CopiarPrompt key={b.id} texto={prompt} />}
          {!pecas && !prompt && <p>Só quem desenvolve vê esta parte, e só em pedido feito pelo site.</p>}
        </div>
      );
    case "previa":
      if (!pode("desenvolver")) return <p>{b.prototipo ? "A prévia já foi enviada ao cliente." : "Nenhuma prévia enviada ainda."}</p>;
      return (
        <div className="grid max-w-[46rem] gap-8">
          {b.prototipo && (
            <div className={`grid justify-items-start gap-4 p-6 ${comentarios.faltam ? "bg-verde" : "bg-menta"}`}>
              <p className="font-semibold">
                {comentarios.faltam ? `${comentarios.faltam === 1 ? "1 comentário" : `${comentarios.faltam} comentários`} do cliente para resolver.` : comentarios.total ? "Todos os comentários do cliente foram resolvidos." : "O cliente já recebeu uma prévia e não deixou comentários."}
              </p>
              <Link to={`${aqui}/revisar`} className="btn btn-preto mx-1">
                Abrir a prévia com os comentários
              </Link>
            </div>
          )}
          {de("prototipo").ok && zap && (
            <div className="grid justify-items-start gap-4 border-2 border-preto p-6">
              <p>A prévia já aparece na área do cliente. Avise pelo WhatsApp também: a mensagem abre escrita, e você confere antes de enviar.</p>
              <BotaoZap endereco={zap} className="mx-1">Avisar pelo WhatsApp</BotaoZap>
            </div>
          )}
          <Form key={`p${eventos[0]?.id}`} method="post" preventScrollReset className="grid gap-6">
            <Campo rotulo="Endereço da prévia" name="url" type="url" required defaultValue={b.prototipo} placeholder="https://" ajuda="O cliente abre, comenta em cima da página e aprova ou pede ajustes." />
            <label>
              <span className="mb-2 block font-semibold">O que ele deve olhar (opcional)</span>
              <textarea name="texto" maxLength={4000} rows={3} className="entrada !min-h-24" />
            </label>
            <div className={botaoSalvar}>
              <button name="acao" value="prototipo" className="btn btn-preto" disabled={ocupado}>
                {b.prototipo ? "Enviar nova versão" : "Enviar prévia"}
              </button>
              <Aviso {...de("prototipo")} />
            </div>
          </Form>
          <p className="text-[0.95rem] text-cinza">Para os comentários funcionarem, a prévia precisa da linha do revisar.js (modelos/README.md). Os sites da Base Kest já têm.</p>
        </div>
      );
    case "conferencia":
      return (
        <Form key={JSON.stringify(conferencia)} method="post" preventScrollReset className="grid max-w-[46rem] gap-2">
          <p className="mb-4 text-lg">O pedido só pode ser concluído com tudo marcado.</p>
          {conferencia.map((i) => (
            <label key={i.id} className="flex gap-4 border-b border-linha py-3.5">
              <input type="checkbox" name="item" value={i.id} defaultChecked={i.feito !== null} disabled={!pode("desenvolver")} className="mt-0.5 h-6 w-6 shrink-0 accent-verde-escuro" />
              <span>
                {i.l}
                {i.feito && <span className="block text-[0.95rem] text-cinza">{`${i.feito.por}, ${dataHora(i.feito.em)}`}</span>}
              </span>
            </label>
          ))}
          {pode("desenvolver") && (
            <div className={`${botaoSalvar} mt-5`}>
              <button name="acao" value="conferencia" className="btn btn-preto" disabled={ocupado}>
                Salvar conferência
              </button>
              <Aviso {...de("conferencia")} />
              {de("conferencia").ok && conferencia.every((i) => i.feito) && (
                <Link to={aqui} className="ligacao py-2">
                  Voltar ao pedido
                </Link>
              )}
            </div>
          )}
        </Form>
      );
    case "cliente":
      return (
        <div className="grid max-w-[46rem] justify-items-start gap-5">
          <p className="text-lg">{b.temConta ? `${b.nome} tem conta e acompanha o pedido.` : `${b.nome} ainda não criou a conta. Com o link de acesso, a pessoa cria a senha e já vê o pedido.`}</p>
          {b.temConta && zap && <BotaoZap endereco={zap} className="mx-1">Falar pelo WhatsApp</BotaoZap>}
          {!b.temConta && pode("clientes") && (
            <Form method="post" preventScrollReset className="grid w-full gap-5">
              <button name="acao" value="convite" className="btn btn-preto mx-1 justify-self-start" disabled={ocupado}>
                {retorno?.link ? "Gerar outro link" : "Gerar link de acesso"}
              </button>
              <Aviso {...de("convite")} />
              {retorno?.link && (
                <div className="grid gap-5 border-2 border-preto p-6">
                  <BotaoZap endereco={retorno.zap} className="mx-1 justify-self-start">Enviar pelo WhatsApp</BotaoZap>
                  <Copiar rotulo="Ou copie o link e envie por onde preferir" texto={retorno.link} botao="Copiar link" />
                </div>
              )}
            </Form>
          )}
          {b.email && (
            <p>
              E-mail:{" "}
              <a className="ligacao break-all" href={`mailto:${b.email}?subject=${encodeURIComponent(`Seu briefing ${b.protocolo} na Mídia Kest`)}`}>
                {b.email}
              </a>
            </p>
          )}
          {indicado && <p>Veio por indicação de outro cliente.</p>}
          {depoimento && (
            <p>
              Deixou um depoimento.{" "}
              {pode("clientes") && (
                <Link to="/admin/depoimentos" className="ligacao">
                  Ler
                </Link>
              )}
            </p>
          )}
          {origem.length > 0 && (
            <div className="border-t-2 border-preto pt-5">
              <h2 className="t3">De onde veio</h2>
              <dl className="mt-3 grid gap-1">
                {origem.map(([k, v]) => (
                  <div key={k} className="break-words">
                    <dt className="inline text-cinza">{ORIGEM[k] ?? k}: </dt>
                    <dd className="inline">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {!email && b.email && <p className="text-[0.95rem] text-cinza">Os avisos por e-mail estão desligados: sem uma mensagem sua, o cliente só vê as novidades quando entra na área dele.</p>}
        </div>
      );
    case "cuidado":
      return pode("situacao") ? (
        <Form key={`r${b.responsavel}${b.prazo}`} method="post" preventScrollReset className="grid max-w-[46rem] gap-6">
          <label>
            <span className="mb-2 block font-semibold">Pessoa</span>
            <select name="responsavel" defaultValue={cuida ? String(b.responsavel) : ""} className="entrada">
              <option value="">Ninguém em especial</option>
              {equipe.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <Campo rotulo="Prazo do próximo passo" name="prazo" type="date" defaultValue={b.prazo} ajuda="Só a equipe vê. Se passar, quem cuida recebe um aviso." />
          <div className={botaoSalvar}>
            <button name="acao" value="responsavel" className="btn btn-preto" disabled={ocupado}>
              Salvar
            </button>
            <Aviso {...de("responsavel")} />
          </div>
        </Form>
      ) : (
        <p className="text-lg">
          {cuida ?? "Ninguém em especial"}
          {b.prazo && `. Prazo do próximo passo: ${dataCurta(b.prazo)}`}
        </p>
      );
    case "anotacoes":
      return (
        <Form method="post" preventScrollReset className="grid max-w-[46rem] gap-5">
          <textarea name="notas" aria-label="Anotações" defaultValue={b.notas} maxLength={10000} rows={8} className="entrada" placeholder="Só a equipe vê" />
          <div className={botaoSalvar}>
            <button name="acao" value="notas" className="btn btn-preto" disabled={ocupado}>
              Salvar
            </button>
            <Aviso {...de("notas")} />
          </div>
        </Form>
      );
    case "historico":
      return (
        <div className="max-w-[46rem]">
          <Historico nome={nomeNoPainel} eventos={eventos} criadoEm={b.criadoEm} briefing={!b.origem.existente} />
        </div>
      );
    case "situacao":
      return (
        <div className="grid max-w-[46rem] gap-14">
          {pode("situacao") && (
            <Form key={`s${b.status}`} method="post" preventScrollReset className="grid gap-6">
              <p className="text-lg">A situação muda sozinha quando você envia a proposta, a prévia ou confirma um pagamento. Use esta tela para pausar, cancelar ou corrigir.</p>
              <p>
                Agora: <strong>{nomeNoPainel(b.status)}</strong>
              </p>
              <label>
                <span className="mb-2 block font-semibold">Mudar para</span>
                <select name="status" defaultValue={b.status} className="entrada">
                  {Object.keys(SITUACOES).map((v) => (
                    <option key={v} value={v}>
                      {nomeNoPainel(v)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="mb-2 block font-semibold">Explicação para o cliente (opcional)</span>
                <textarea name="texto" maxLength={4000} rows={3} className="entrada !min-h-24" />
              </label>
              <div className={botaoSalvar}>
                <button name="acao" value="situacao" className="btn btn-preto" disabled={ocupado}>
                  Mudar a situação
                </button>
                <Aviso {...de("situacao")} />
              </div>
            </Form>
          )}
          {!pode("apagar") ? null : registro ? (
            <p className="text-cinza">Este pedido tem termo assinado ou cobranças. Por isso, não pode ser apagado.</p>
          ) : (
            <Form method="post">
              <button name="acao" value="apagar" className="py-2 font-semibold text-erro underline underline-offset-4" onClick={pedeAntes({ titulo: "Apagar este pedido?", texto: `O pedido de ${b.empresa} some, com os recados e o histórico. Não dá para desfazer.`, sim: "Apagar o pedido" })}>
                Apagar este pedido
              </button>
              <Aviso {...de("apagar")} />
            </Form>
          )}
        </div>
      );
  }
}
