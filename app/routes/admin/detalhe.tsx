// Um pedido no painel: recados, situação, protótipo, prompt, valores e respostas do briefing.
import { data as resposta, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/detalhe";
import { Copiar } from "~/components/Contratacao";
import { CopiarPrompt } from "~/components/CopiarPrompt";
import { Pecas } from "~/components/Pecas";
import { PainelEstimativa } from "~/components/Estimativa";
import { Aviso, Campo, Conversa, Historico, Voltar } from "~/components/Painel";
import type { Acesso } from "~/lib/acessos";
import { arquivosDo, ENVIO_GRANDE, lerFormulario } from "~/lib/arquivos.server";
import { conferir, exigir, numeroDe } from "~/lib/auth.server";
import { limpar, resumo } from "~/lib/briefing";
import { linkConvite } from "~/lib/cliente.server";
import { faltamNa, itensDa, marcar } from "~/lib/conferencia";
import { contratoDe, faltaPagar, iniciarMensalidade, propostaAtual, temRegistroFinanceiro } from "~/lib/contratacao.server";
import { enviarPrototipo, escrever, eventosDe, lerMensagens, mudarSituacao, resumoMensagem } from "~/lib/conversa.server";
import { dataHora } from "~/lib/datas";
import { depoimentoDo } from "~/lib/depoimentos.server";
import { avisarCliente, avisarPessoa, emailLigado } from "~/lib/email.server";
import { concluirExtra, extrasDoPedido } from "~/lib/extras.server";
import { anotar, colegas } from "~/lib/equipe.server";
import { ehSituacao, nomeNoPainel, situacao, situacaoDoCliente, SITUACOES, urlPrototipo } from "~/lib/pedidos";
import { marcacoesDo } from "~/lib/marcacoes.server";
import { calcular } from "~/lib/precos";
import { pecasDoPedido } from "~/lib/pecas";
import { montarPrompt } from "~/lib/prompt";
import { dataCurta, ehData, hoje as dataDeHoje } from "~/lib/financeiro";
import { respostasPara } from "~/lib/respostas.server";
import { absoluteUrl } from "~/lib/site";
import { siteDoPedido } from "~/lib/sites.server";
import { apagarBriefing, gravarConferencia, gravarNotas, gravarResponsavel, pegarBriefing, pegarPrecos } from "~/lib/store.server";

async function pedido(id: string) {
  const b = await pegarBriefing(Number(id) || 0);
  if (!b) throw resposta(null, { status: 404 });
  return b;
}

// Perguntas do briefing que só algumas pessoas veem.
const CONTATO = ["whatsapp", "email"];
const DINHEIRO = ["investimento"];
const ehCuidado = (plano: string) => plano !== "entrega";

export async function loader({ request, params }: Route.LoaderArgs) {
  const { nome: meuNome, acessos } = await exigir(request, "pedidos");
  const pode = (a: Acesso) => acessos.includes(a);
  const b = await pedido(params.id);
  const contato = pode("recados") || pode("clientes") || pode("propostas") || pode("financeiro");
  const dinheiro = pode("propostas") || pode("financeiro");
  const oculto = [...(contato ? [] : CONTATO), ...(dinheiro ? [] : DINHEIRO)];
  const [eventos, mensagens, proposta, contrato, registro, site, equipe, extras, marcacoes, depoimento, respostasProntas] = await Promise.all([eventosDe(b.id), lerMensagens({ briefing: b.id }, "agencia", pode("recados")), propostaAtual(b.id), contratoDe(b.id), temRegistroFinanceiro(b.id), siteDoPedido(b.id), colegas(), extrasDoPedido(b.id), marcacoesDo(b.id), depoimentoDo(b.id), pode("recados") ? respostasPara(b) : []]);
  // Sem orçamento gravado (estava desligado no envio), mostra a conta com a tabela de hoje.
  const hoje = b.estimativa || b.origem.existente ? null : calcular(limpar(b.respostas), await pegarPrecos());
  const contratacao = b.origem.existente ? "Este site já existia antes do painel. Não tem proposta nem termo." : contrato ? "Termo assinado." : proposta ? { enviada: "Proposta enviada, esperando a resposta.", aceita: "Proposta aceita. Falta assinar o termo.", recusada: "O cliente pediu mudanças na proposta.", substituida: "" }[proposta.status] : "Nenhuma proposta enviada.";
  // Só vai para o navegador o que a pessoa pode ver.
  const { id, protocolo, status, nome, empresa, tipo, plano, origem, prototipo, notas, criadoEm, responsavel, prazo } = b;
  const cuidado = ehCuidado(proposta?.plano ?? b.plano);
  const enviadas = marcacoes.filter((m) => m.enviada);
  return {
    acessos, meuNome, site: site ?? null, cuidado, respostasProntas,
    equipe: equipe.filter((c) => c.acessos.includes("pedidos")).map((c) => ({ id: c.id, nome: c.nome })), hoje: dataDeHoje(),
    extras: extras.filter((x) => x.status === "paga").map(({ id, nome, detalhes, feitoEm }) => ({ id, nome, detalhes, feitoEm })),
    comentarios: { total: enviadas.length, faltam: enviadas.filter((m) => !m.feita).length },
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
  if (!f) return resposta({ acao: "escrever", ok: "", erro: ENVIO_GRANDE, link: "" }, { status: 413 });
  const acao = String(f.get("acao"));
  if (ACESSO_DA_ACAO[acao]) conferir(eu, ACESSO_DA_ACAO[acao]);
  const aqui = `/admin/briefing/${b.id}`;
  const texto = String(f.get("texto") ?? "").trim().slice(0, 4000);
  const caminho = `/cliente/pedido/${b.protocolo}`;
  const bom = (ok: string, link = "") => resposta({ acao, ok, erro: "", link });
  const ruim = (erro: string) => resposta({ acao, ok: "", erro, link: "" }, { status: 400 });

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
      return bom(faltam ? `Salvo. ${faltam === 1 ? "Falta 1 item." : `Faltam ${faltam} itens.`}` : "Tudo conferido. O pedido já pode ir para Concluído.");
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
      if (s === "feedback" && !b.prototipo) return ruim("Envie o link do protótipo no bloco abaixo: a situação muda sozinha.");
      if (s === "proposta" || s === "assinatura") {
        const p = await propostaAtual(b.id);
        if (s === "proposta" && p?.status !== "enviada") return ruim("Envie a proposta em Contratação: a situação muda sozinha.");
        if (s === "assinatura" && (p?.status !== "aceita" || (await contratoDe(b.id)))) return ruim("Esta situação começa quando o cliente aceita a proposta.");
      }
      if (s === "concluido") {
        const p = await propostaAtual(b.id);
        const faltam = faltamNa(b.conferencia, ehCuidado(p?.plano ?? b.plano)).length;
        if (faltam) return ruim(`Termine a lista de conferência antes de concluir: ${faltam === 1 ? "falta 1 item" : `faltam ${faltam} itens`}.`);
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
      await anotar(eu, `Enviou o protótipo de ${b.empresa}`, aqui);
      void avisarCliente(b, `A prévia do seu site está pronta: ${b.protocolo}`, [situacao("feedback").txt, texto].filter(Boolean).join("\n\n"), caminho);
      return bom("Protótipo enviado");
    }
    case "convite":
      if (b.clienteId) return ruim("Este pedido já tem conta.");
      await anotar(eu, `Gerou o link de acesso do cliente de ${b.empresa}`, aqui);
      return bom("Link criado. Vale 7 dias.", absoluteUrl(await linkConvite(b.id)));
    case "notas":
      await gravarNotas(b.id, String(f.get("notas") ?? "").slice(0, 10_000));
      return bom("Salvo");
    case "apagar":
      if (await temRegistroFinanceiro(b.id)) return ruim("Este pedido tem termo assinado ou cobranças e não pode ser apagado.");
      await apagarBriefing(b.id);
      await anotar(eu, `Apagou o pedido ${b.protocolo}, de ${b.empresa}`);
      return redirect("/admin");
  }
  throw resposta(null, { status: 400 });
}

const ORIGEM: Record<string, string> = { utm_source: "Rede", utm_medium: "Formato", utm_campaign: "Campanha", utm_content: "Anúncio", referencia: "Site de origem", entrada: "Primeira página" };

export default function Detalhe({ loaderData, actionData }: Route.ComponentProps) {
  const { b, site, cuidado, equipe, hoje, extras, comentarios, depoimento, indicado, conferencia, respostasProntas, eventos, mensagens, contratacao, registro, temProposta, estimativa, deHoje, prompt, pecas, email, respostas, acessos, meuNome } = loaderData;
  const pode = (a: Acesso) => acessos.includes(a);
  const ocupado = useNavigation().state !== "idle";
  const origem = Object.entries(b.origem).filter(([k, v]) => v && k !== "existente");
  const de = (acao: string) => (!ocupado && actionData?.acao === acao ? { erro: actionData.erro, ok: actionData.ok } : {});
  const s = situacao(b.status);
  const atrasado = s.vez === "agencia" && b.prazo !== "" && b.prazo < hoje;
  const cuida = equipe.find((c) => c.id === b.responsavel)?.nome;
  const aFazer = extras.filter((x) => !x.feitoEm);
  const marcados = conferencia.filter((i) => i.feito).length;
  const confere = ["desenvolvimento", "feedback", "ajustes", "parcela2", "entrega"].includes(b.status);
  return (
    <>
      <Voltar to="/admin">Voltar para a lista</Voltar>
      <h1 className="t2 mt-5 break-words">{b.empresa}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className={`px-3 py-1 font-semibold ${s.vez === "agencia" ? "bg-verde" : "bg-menta"}`}>{nomeNoPainel(b.status)}</span>
        <span className="text-cinza">
          Protocolo {b.protocolo}, recebido em {dataHora(b.criadoEm)}
        </span>
        {atrasado && <span className="bg-erro px-3 py-1 font-semibold text-white">Atrasado</span>}
      </p>
      <div className="mt-10 grid gap-12 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid min-w-0 content-start gap-14">
          {extras.length > 0 && (
            <section className={aFazer.length ? "bg-verde p-6" : "border-t-2 border-preto pt-5"}>
              <h2 className="t3">{aFazer.length ? "Extras pagos, para fazer" : "Extras feitos"}</h2>
              <ul className="mt-4 grid gap-4">
                {extras.map((x) => (
                  <li key={x.id} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
                    <div className="min-w-0">
                      <p className="font-semibold break-words">{x.nome}</p>
                      {x.detalhes && <p className="break-words whitespace-pre-line">{x.detalhes}</p>}
                      {x.feitoEm && <p className="text-[0.95rem]">Feito em {dataHora(x.feitoEm)}</p>}
                    </div>
                    {!x.feitoEm && pode("desenvolver") && (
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
          <section>
            <h2 className="t3 mb-5">Recados</h2>
            {!b.temConta && <p className="mb-5 border-l-8 border-verde bg-menta p-4">O cliente ainda não criou a conta, então não vê os recados.{pode("clientes") && " Em Cliente, nesta página, gere o link e envie para ele."}</p>}
            <Conversa anexos respostas={respostasProntas} mensagens={mensagens} eu="agencia" meuNome={meuNome} leitura={!pode("recados")} outro={b.nome} vazio="Nenhum recado ainda." />
          </section>
          <div className="grid gap-8">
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
        </div>
        <aside className="grid min-w-0 content-start gap-10">
          <section className="border-t-2 border-preto pt-5">
            <h2 className="t3">Quem cuida</h2>
            {pode("situacao") ? (
              <Form key={`r${b.responsavel}${b.prazo}`} method="post" preventScrollReset className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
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
                <div className="flex flex-wrap items-center gap-5 pl-1 sm:col-span-2 lg:col-span-1">
                  <button name="acao" value="responsavel" className="btn btn-preto" disabled={ocupado}>
                    Salvar
                  </button>
                  <Aviso {...de("responsavel")} />
                </div>
              </Form>
            ) : (
              <p className="mt-2">
                {cuida ?? "Ninguém em especial"}
                {b.prazo && `. Prazo do próximo passo: ${dataCurta(b.prazo)}`}
              </p>
            )}
          </section>

          <div className="grid gap-4 border-2 border-preto p-6">
            <h2 className="t3">Contratação</h2>
            <p>{contratacao}</p>
            {(pode("propostas") || pode("financeiro")) && (
              <Link to={`/admin/briefing/${b.id}/contratacao`} className="btn btn-preto mx-1 justify-self-start">
                {temProposta || !pode("propostas") ? "Abrir contratação" : "Preparar proposta"}
              </Link>
            )}
          </div>

          {pecas && <Pecas p={pecas} />}
          {prompt && <CopiarPrompt key={b.id} texto={prompt} />}

          {pode("sites") && (site || cuidado) && (
            <div className="grid gap-4 border-2 border-preto p-6">
              <h2 className="t3">Site no painel</h2>
              <p>{site ? `${site.ligado ? "No ar" : "Fora do ar"}${site.conectado ? "." : ", mas sem contato com o painel."}` : "Ainda não está ligado. Com ele ligado, o site sai do ar e volta sozinho conforme a mensalidade."}</p>
              <Link to={site ? "/admin/sites" : `/admin/sites?pedido=${b.id}`} className="ligacao justify-self-start">
                {site ? "Abrir em Sites" : "Ligar ao painel"}
              </Link>
            </div>
          )}

          {(confere || marcados > 0) && (
            <details className="border-2 border-preto p-6" open={b.status === "entrega" || undefined}>
              <summary className="font-semibold">
                Conferência da entrega: {marcados} de {conferencia.length}
              </summary>
              <Form key={JSON.stringify(conferencia)} method="post" preventScrollReset className="mt-5 grid gap-4">
                <p className="text-cinza">O pedido só vai para Concluído com tudo marcado.</p>
                {conferencia.map((i) => (
                  <label key={i.id} className="flex gap-3">
                    <input type="checkbox" name="item" value={i.id} defaultChecked={i.feito !== null} disabled={!pode("desenvolver")} className="mt-1 h-5 w-5 shrink-0 accent-verde-escuro" />
                    <span>
                      {i.l}
                      {i.feito && <span className="block text-[0.95rem] text-cinza">{`${i.feito.por}, ${dataHora(i.feito.em)}`}</span>}
                    </span>
                  </label>
                ))}
                {pode("desenvolver") && (
                  <div className="flex flex-wrap items-center gap-5 pl-1">
                    <button name="acao" value="conferencia" className="btn btn-preto" disabled={ocupado}>
                      Salvar conferência
                    </button>
                    <Aviso {...de("conferencia")} />
                  </div>
                )}
              </Form>
            </details>
          )}

          {pode("situacao") && <Form key={`s${b.status}`} method="post" preventScrollReset className="grid gap-5 border-t-2 border-preto pt-5">
            <h2 className="t3">Situação</h2>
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
              <textarea name="texto" maxLength={4000} rows={2} className="entrada !min-h-20" />
            </label>
            <div className="flex flex-wrap items-center gap-5 pl-1">
              <button name="acao" value="situacao" className="btn btn-preto" disabled={ocupado}>
                Atualizar
              </button>
              <Aviso {...de("situacao")} />
            </div>
          </Form>}

          {pode("desenvolver") && <Form key={`p${eventos[0]?.id}`} method="post" preventScrollReset className="grid gap-5 border-t-2 border-preto pt-5">
            <h2 className="t3">Protótipo</h2>
            {comentarios.total > 0 && (
              <p className={comentarios.faltam ? "bg-verde p-4" : ""}>
                {comentarios.faltam ? `${comentarios.faltam === 1 ? "1 comentário" : `${comentarios.faltam} comentários`} do cliente para resolver. ` : "Todos os comentários do cliente foram resolvidos. "}
                <Link to={`/admin/briefing/${b.id}/revisar`} className="inline-block py-1.5 font-semibold underline underline-offset-4">
                  Ver em cima do protótipo
                </Link>
              </p>
            )}
            <Campo rotulo="Endereço" name="url" type="url" required defaultValue={b.prototipo} placeholder="https://" ajuda="O cliente abre, comenta em cima da página e aprova ou pede ajustes. Para os comentários funcionarem, o protótipo precisa da linha do revisar.js (modelos/README.md)." />
            <label>
              <span className="mb-2 block font-semibold">O que ele deve olhar (opcional)</span>
              <textarea name="texto" maxLength={4000} rows={2} className="entrada !min-h-20" />
            </label>
            <div className="flex flex-wrap items-center gap-5 pl-1">
              <button name="acao" value="prototipo" className="btn btn-preto" disabled={ocupado}>
                {b.prototipo ? "Enviar nova versão" : "Enviar protótipo"}
              </button>
              <Aviso {...de("prototipo")} />
            </div>
          </Form>}

          <div className="grid gap-4 bg-menta p-6">
            <h2 className="t3">Cliente</h2>
            <p>{b.temConta ? `${b.nome} tem conta e acompanha o pedido.` : `${b.nome} ainda não criou a conta.`}</p>
            {indicado && <p>Veio por indicação de outro cliente.</p>}
            {depoimento && (
              <p>
                Deixou um depoimento.{" "}
                {pode("clientes") && (
                  <Link to="/admin/depoimentos" className="font-semibold underline underline-offset-4">
                    Ler
                  </Link>
                )}
              </p>
            )}
            {!b.temConta && pode("clientes") && (
              <Form method="post" preventScrollReset className="grid gap-3">
                <button name="acao" value="convite" className="btn btn-preto mx-1 justify-self-start" disabled={ocupado}>
                  Gerar link de acesso
                </button>
                <Aviso {...de("convite")} />
                {actionData?.link && <Copiar rotulo="Envie este link para o cliente" texto={actionData.link} botao="Copiar link" />}
              </Form>
            )}
            {b.email && <a className="ligacao justify-self-start break-all" href={`mailto:${b.email}?subject=${encodeURIComponent(`Seu briefing ${b.protocolo} na Mídia Kest`)}`}>
              {b.email}
            </a>}
            {!email && b.email && <p className="text-[0.95rem] text-cinza">Os avisos por e-mail estão desligados: o cliente só vê as novidades quando entra na área dele.</p>}
          </div>

          {estimativa && (
            <div className="escuro p-6">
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

          <section className="border-t-2 border-preto pt-5">
            <h2 className="t3 mb-5">Histórico</h2>
            <Historico nome={nomeNoPainel} eventos={eventos} criadoEm={b.criadoEm} briefing={!b.origem.existente} />
          </section>

          <Form method="post" preventScrollReset className="grid gap-5 border-t-2 border-preto pt-5">
            <label>
              <span className="t3 mb-4 block font-medium">Anotações</span>
              <textarea name="notas" defaultValue={b.notas} maxLength={10000} className="entrada" placeholder="Só a equipe vê" />
            </label>
            <div className="flex items-center gap-5 pl-1">
              <button name="acao" value="notas" className="btn btn-preto" disabled={ocupado}>
                Salvar
              </button>
              <Aviso {...de("notas")} />
            </div>
          </Form>

          {origem.length > 0 && (
            <div>
              <h2 className="text-lg">De onde veio</h2>
              <dl className="mt-3 grid gap-1 text-cinza">
                {origem.map(([k, v]) => (
                  <div key={k} className="break-words">
                    <dt className="inline font-semibold">{ORIGEM[k] ?? k}: </dt>
                    <dd className="inline">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {!pode("apagar") ? null : registro ? (
            <p className="text-cinza">Este pedido tem termo assinado ou cobranças. Por isso, não pode ser apagado.</p>
          ) : (
          <Form method="post" onSubmit={(e) => !confirm(`Apagar o pedido de ${b.empresa}, com recados e histórico? Não dá para desfazer.`) && e.preventDefault()}>
            <button name="acao" value="apagar" className="py-2 font-semibold text-erro underline underline-offset-4">
              Apagar este pedido
            </button>
            <Aviso {...de("apagar")} />
          </Form>
          )}
        </aside>
      </div>
    </>
  );
}
