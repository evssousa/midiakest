// Proposta, contrato, cobranças e mensalidade de um pedido.
import { useState } from "react";
import { data as resposta, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/contratacao";
import { Abas, Parte, useAbas } from "~/components/Abas";
import { AcoesCobranca, AvisoCobranca } from "~/components/AcoesCobranca";
import { LinhaCobranca, ProvaAssinatura, ResumoProposta, TextoContrato } from "~/components/Contratacao";
import { Aviso, Campo, Voltar } from "~/components/Painel";
import { pedeAntes } from "~/components/Pergunta";
import { BotaoZap } from "~/components/Zap";
import { conferir, exigir, sameOrigin } from "~/lib/auth.server";
import {
  assinaturaDe,
  cancelarCobranca,
  cobrancaAvulsa,
  cobrancasDoPedido,
  confirmarPagamento,
  contratoDe,
  dadosLegais,
  enviarProposta,
  garantirMensalidades,
  gravarAssinatura,
  lembretes,
  lerContratacao,
  ligarPagamento,
  naoRecebido,
  novoCodigo,
  pararAssinatura,
  propostaAtual,
  reabrirCobranca,
} from "~/lib/contratacao.server";
import { RODADAS } from "~/lib/briefing";
import { montarContrato, validadeLegivel } from "~/lib/contrato";
import { avisarCliente } from "~/lib/email.server";
import { anotar } from "~/lib/equipe.server";
import { avisarExtraPago } from "~/lib/extras.server";
import { dataCurta, ehData, FORMAS, hoje, maisDias } from "~/lib/financeiro";
import { lerIndicacao, porcento, saldoDo, usarCredito } from "~/lib/indicacoes.server";
import { nomeNoPainel, urlPrototipo } from "~/lib/pedidos";
import { lerReais, reais } from "~/lib/precos";
import { RECURSOS } from "~/lib/recursos";
import { absoluteUrl, TIPO_LABEL, type TipoId } from "~/lib/site";
import { pegarBriefing, type Briefing } from "~/lib/store.server";
import { zapPara, zapSituacao } from "~/lib/zap";

async function pedido(id: string) {
  const b = await pegarBriefing(Number(id) || 0);
  if (!b) throw resposta(null, { status: 404 });
  return b;
}

/** Ponto de partida do escopo: o que o cliente marcou no briefing. */
function escopoInicial(b: Briefing) {
  const lista = (k: string) => (Array.isArray(b.respostas[k]) ? (b.respostas[k] as string[]) : []);
  const l: string[] = [TIPO_LABEL[b.tipo as TipoId] ?? ""];
  if (b.respostas.visual === "exclusivo") l.push(`Visual exclusivo, criado do zero: você aprova um desenho navegável antes da construção, com até ${RODADAS} rodadas de ajuste incluídas. Rodada é uma lista de pedidos enviada de uma vez. Outras rodadas têm orçamento próprio`);
  if (lista("paginas").length) l.push(`Páginas: ${lista("paginas").join(", ")}`);
  for (const r of RECURSOS) if (lista("recursos").includes(r.v)) l.push(r.l);
  return l
    .filter(Boolean)
    .map((x) => `- ${x}`)
    .join("\n");
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { acessos } = await exigir(request, "propostas", "financeiro");
  const dinheiro = acessos.includes("financeiro");
  const b = await pedido(params.id);
  await garantirMensalidades();
  const [proposta, contrato, cobrancas, mensalidade, c, dados] = await Promise.all([propostaAtual(b.id), contratoDe(b.id), cobrancasDoPedido(b.id), assinaturaDe(b.id), lerContratacao(), b.clienteId ? dadosLegais(b.clienteId) : null]);
  const plano: "entrega" | "gestao" = proposta?.plano ?? (b.plano === "gestao" ? "gestao" : "entrega");
  const e = b.estimativa;
  const previa =
    proposta && !contrato
      ? montarContrato(c, { ...proposta, protocolo: b.protocolo, cliente: { nome: dados?.nome ?? "[nome do cliente]", documento: dados?.documento ?? "", endereco: dados?.endereco ?? "[endereço do cliente]", email: b.email } })
      : "";
  const [indicacao, credito] = await Promise.all([b.indicadoPor ? lerIndicacao() : null, b.clienteId && dinheiro ? saldoDo(b.clienteId) : 0]);
  return {
    credito,
    // null: não veio por indicação.
    indicado: indicacao ? (indicacao.ativo && indicacao.descontoPct ? porcento(indicacao.descontoPct, indicacao.teto, " de desconto no desenvolvimento") : "") : null,
    b: { id: b.id, empresa: b.empresa, protocolo: b.protocolo, status: b.status, temConta: Boolean(b.clienteId) },
    proposta,
    contrato,
    zap: b.clienteId ? zapPara(b.whatsapp, zapSituacao(b, "proposta", absoluteUrl(`/cliente/pedido/${b.protocolo}`))) : "",
    zaps: dinheiro ? await lembretes(cobrancas) : {},
    clientes: acessos.includes("clientes"),
    pedidos: acessos.includes("pedidos"),
    cobrancas: dinheiro ? cobrancas : [],
    mensalidade: dinheiro ? mensalidade : null,
    dinheiro,
    propoe: acessos.includes("propostas"),
    ajusta: acessos.includes("ajustes"),
    previa,
    liberado: c.liberado,
    temPix: Boolean(c.pixChave),
    hoje: hoje(),
    codigo: novoCodigo(),
    // O que o cliente viu no fim do briefing. Proposta acima disso precisa de confirmação.
    visto: e && !e.aberta ? { entrega: e.entrega.de, gestao: e.gestao.de, mensal: e.gestao.mensal ?? 0 } : null,
    inicial: {
      plano,
      escopo: proposta?.escopo ?? escopoInicial(b),
      prazo: proposta?.prazo ?? "",
      valor: proposta ? proposta.valor + proposta.desconto : (e ? (plano === "gestao" ? e.gestao.de : e.entrega.de) : null),
      mensal: proposta?.mensal || (e?.gestao.mensal ?? null),
      entregue: proposta?.entregue ? proposta.entregue + proposta.desconto : (e?.entrega.de ?? null),
      validade: maisDias(hoje(), 15),
    },
    proximoMes: maisDias(`${hoje().slice(0, 7)}-28`, 5).slice(0, 7),
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  const eu = await exigir(request, "propostas", "financeiro");
  if (!sameOrigin(request)) throw resposta(null, { status: 403 });
  const b = await pedido(params.id);
  const f = await request.formData();
  const acao = String(f.get("acao"));
  const s = (k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
  conferir(eu, acao === "proposta" ? "propostas" : "financeiro");
  const id = Number(f.get("cobranca")) || 0;
  const alvo = id ? (await cobrancasDoPedido(b.id)).find((c) => c.id === id) : undefined;
  const bom = async (ok: string) => {
    await anotar(eu, `${ok}: ${b.empresa}${alvo ? `, ${alvo.descricao}, ${reais(alvo.valor)}` : ""}`, `/admin/briefing/${b.id}/contratacao`);
    return resposta({ acao, ok, erro: "" });
  };
  const ruim = (erro: string) => resposta({ acao, ok: "", erro }, { status: 400 });
  const antiga = () => ruim("Esta cobrança já mudou. Atualize a página.");
  const caminho = `/cliente/pedido/${b.protocolo}`;

  switch (acao) {
    case "proposta": {
      const plano = s("plano") === "gestao" ? "gestao" : "entrega";
      const escopo = s("escopo", 8000).replace(/\r\n/g, "\n");
      const prazo = s("prazo");
      const valor = lerReais(s("valor", 30));
      const mensal = plano === "gestao" ? lerReais(s("mensal", 30)) : 0;
      const entregue = plano === "gestao" ? lerReais(s("entregue", 30)) : 0;
      const validade = s("validade", 10);
      if (!escopo) return ruim("Descreva o que será feito.");
      if (!valor) return ruim("Confira o valor do desenvolvimento. Exemplo: 1.500,00");
      if (mensal === undefined || mensal === null || (plano === "gestao" && !mensal)) return ruim("No site cuidado, informe a mensalidade. Exemplo: 120,00");
      if (entregue === undefined || entregue === null || (plano === "gestao" && entregue < valor)) return ruim("Informe quanto o projeto custaria como site entregue. Não pode ser menor que a entrada.");
      if (!prazo) return ruim("Escreva o prazo.");
      if (!ehData(validade) || validade < hoje()) return ruim("A validade precisa ser hoje ou uma data futura.");
      const e = b.estimativa;
      const limite = e && !e.aberta ? (plano === "gestao" ? e.gestao.de : e.entrega.de) : 0;
      const acima = limite > 0 && (valor > limite || (plano === "gestao" && (mensal ?? 0) > (e?.gestao.mensal ?? 0)));
      if (acima && f.get("acima") !== "on") return ruim(`O valor passa do orçamento que o cliente viu no briefing (${reais(limite)}${plano === "gestao" ? ` e ${reais(e?.gestao.mensal ?? 0)} por mês` : ""}). Se o pedido mudou na conversa, escreva no escopo o que entrou a mais e marque a confirmação.`);
      if (!(await enviarProposta(b.id, { plano, escopo, prazo, valor, mensal, entregue, validade }))) return ruim("O termo deste pedido já foi assinado. A proposta não muda mais.");
      void avisarCliente(b, `A proposta do pedido ${b.protocolo} chegou`, `A proposta está pronta para você ler e responder. Ela vale até ${dataCurta(validade)}.`, caminho);
      return bom("Proposta enviada");
    }
    case "avulsa": {
      const descricao = s("descricao", 160);
      const valor = lerReais(s("valor", 30));
      const vencimento = s("vencimento", 10);
      if (!descricao) return ruim("Escreva do que é a cobrança.");
      if (!valor) return ruim("Confira o valor. Exemplo: 150,00");
      if (!ehData(vencimento) || vencimento < hoje()) return ruim("O vencimento precisa ser hoje ou uma data futura.");
      const codigo = s("codigo", 16);
      if (!/^[0-9a-f]{16}$/.test(codigo)) return ruim("Atualize a página e tente de novo.");
      await cobrancaAvulsa(b.id, codigo, { descricao, valor, vencimento });
      void avisarCliente(b, `Nova cobrança no pedido ${b.protocolo}`, `${descricao}: ${reais(valor)}, com vencimento em ${dataCurta(vencimento)}.`, "/cliente/financeiro");
      return bom("Cobrança criada");
    }
    case "confirmar": {
      const forma = s("forma", 30);
      if (!FORMAS.includes(forma)) return ruim("Escolha a forma de pagamento.");
      if (!(await confirmarPagamento(id, b.id, forma, s("multa") === "on"))) return antiga();
      void avisarCliente(b, `Pagamento confirmado: ${b.protocolo}`, "Recebemos o seu pagamento. Obrigado!", caminho);
      await avisarExtraPago(id);
      return bom("Pagamento confirmado");
    }
    case "credito": {
      const r = await usarCredito(id, b.id);
      if ("erro" in r) return ruim(r.erro);
      if (r.quitou && (await confirmarPagamento(id, b.id, "Crédito"))) await avisarExtraPago(id);
      void avisarCliente(b, `Crédito usado no pedido ${b.protocolo}`, `Abatemos ${reais(r.abatido)} do seu crédito em "${alvo?.descricao}".`, "/cliente/financeiro");
      return bom(`Crédito de ${reais(r.abatido)} usado`);
    }
    case "nao-recebi":
      return (await naoRecebido(id, b.id)) ? bom("Aviso desfeito") : antiga();
    case "reabrir":
      return (await reabrirCobranca(id, b.id)) ? bom("Cobrança reaberta") : antiga();
    case "cancelar":
      return (await cancelarCobranca(id, b.id)) ? bom("Cobrança cancelada") : antiga();
    case "link": {
      const link = s("link", 500);
      const url = link ? urlPrototipo(link) : null;
      if (link && !url) return ruim("Use um endereço completo, começando com https://");
      await ligarPagamento(id, b.id, url);
      return bom("Link salvo");
    }
    case "mensalidade": {
      const valor = lerReais(s("valor", 30));
      const dia = Number(s("dia", 2));
      const inicio = s("inicio", 7);
      if (!valor) return ruim("Confira o valor da mensalidade. Exemplo: 120,00");
      if (!Number.isInteger(dia) || dia < 1 || dia > 28) return ruim("O dia do vencimento vai de 1 a 28.");
      if (!ehData(`${inicio}-01`)) return ruim("Escolha o primeiro mês.");
      const atual = await assinaturaDe(b.id);
      // Um mês que já passou criaria cobranças atrasadas de uma vez só.
      if (inicio < hoje().slice(0, 7) && !(atual?.ativa && atual.inicio === inicio)) return ruim("O primeiro mês não pode ser um mês que já passou.");
      // A cobrança já nasceria atrasada, e o prazo antes de o site sair do ar conta do vencimento.
      if (`${inicio}-${String(dia).padStart(2, "0")}` < hoje() && !(atual?.ativa && atual.inicio === inicio)) return ruim("Esse dia já passou neste mês. Escolha outro dia ou comece no mês que vem.");
      await gravarAssinatura(b.id, { valor, dia, inicio });
      return bom("Mensalidade salva");
    }
    case "parar":
      await pararAssinatura(b.id);
      return bom("Mensalidade parada");
  }
  throw resposta(null, { status: 400 });
}

const campo = (c: number | null) => (c === null ? "" : (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: c % 100 ? 2 : 0 }));
const STATUS = { enviada: "Esperando a resposta do cliente", aceita: "Aceita pelo cliente", recusada: "O cliente pediu mudanças", substituida: "Trocada por outra" };
const ABRE = "py-2 font-semibold underline underline-offset-4";

function NovaProposta({ inicial, visto, outra, erro, ocupado }: { inicial: Route.ComponentProps["loaderData"]["inicial"]; visto: Route.ComponentProps["loaderData"]["visto"]; outra: boolean; erro?: string; ocupado: boolean }) {
  const [gestao, setGestao] = useState(inicial.plano === "gestao");
  return (
    <details open={!outra || Boolean(erro) || undefined} className="mt-6">
      <summary className={outra ? ABRE : "hidden"}>Enviar outra proposta no lugar desta</summary>
      <Form method="post" preventScrollReset className="mt-5 grid gap-6 sm:grid-cols-2" noValidate>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 font-semibold">Formato</legend>
          <div className="flex flex-wrap gap-3">
            {(["entrega", "gestao"] as const).map((v) => (
              <label key={v} className="escolha">
                <input type="radio" name="plano" value={v} defaultChecked={inicial.plano === v} onChange={() => setGestao(v === "gestao")} />
                {v === "gestao" ? "Site cuidado" : "Site entregue"}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="sm:col-span-2">
          <span className="mb-2 block font-semibold">O que será feito</span>
          <textarea name="escopo" defaultValue={inicial.escopo} maxLength={8000} rows={8} className="entrada" />
          <span className="mt-1.5 block text-[0.95rem] text-cinza">Entra no termo. O que não estiver aqui vira orçamento à parte.</span>
        </label>
        <Campo rotulo={gestao ? "Entrada pelo desenvolvimento" : "Valor do desenvolvimento"} name="valor" inputMode="decimal" autoComplete="off" defaultValue={campo(inicial.valor)} placeholder="1.500,00" ajuda="Dividido em 50% para começar e 50% na aprovação da prévia." />
        {gestao && <Campo rotulo="Mensalidade" name="mensal" inputMode="decimal" autoComplete="off" defaultValue={campo(inicial.mensal)} placeholder="120,00" ajuda="Começa depois da publicação." />}
        {gestao && <Campo className="sm:col-span-2" rotulo="Valor como site entregue" name="entregue" inputMode="decimal" autoComplete="off" defaultValue={campo(inicial.entregue)} placeholder="3.000,00" ajuda="Entra no termo. Quem quiser levar o site paga a diferença entre este valor e o que já pagou de entrada e mensalidades." />}
        <Campo className="sm:col-span-2" rotulo="Prazo" name="prazo" defaultValue={inicial.prazo} maxLength={200} placeholder="Quando sai a prévia e quando o site é publicado" />
        <Campo rotulo="A proposta vale até" name="validade" type="date" defaultValue={inicial.validade} />
        {visto && (
          <div className="grid gap-2 border-l-8 border-verde bg-menta p-4 sm:col-span-2">
            <p>
              O cliente viu no briefing: {gestao ? `${reais(visto.gestao)} de entrada e ${reais(visto.mensal)} por mês` : reais(visto.entrega)}. Pelo Código de Defesa do Consumidor, o preço mostrado vale. Só cobre mais se o pedido mudou na conversa.
            </p>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="acima" className="mt-1 h-5 w-5 shrink-0 accent-verde-escuro" />
              <span>O valor passa do orçamento porque o pedido mudou, e o escopo diz o que entrou a mais.</span>
            </label>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-5 pl-1 sm:col-span-2">
          <button name="acao" value="proposta" className="btn btn-preto" disabled={ocupado}>
            Enviar proposta
          </button>
          <Aviso erro={erro} />
        </div>
      </Form>
    </details>
  );
}

export default function TelaContratacao({ loaderData, actionData }: Route.ComponentProps) {
  const { b, proposta, contrato, cobrancas, mensalidade, previa, liberado, temPix, inicial, proximoMes, dinheiro, propoe, ajusta } = loaderData;
  const ajustes = ajusta ? (
    <Link to="/admin/ajustes?parte=termo" className="ligacao">
      Ajustes
    </Link>
  ) : (
    "Ajustes (peça a um administrador)"
  );
  const ocupado = useNavigation().state !== "idle";
  const de = (acao: string): { erro?: string; ok?: string } => (!ocupado && actionData?.acao === acao ? { erro: actionData.erro, ok: actionData.ok } : {});
  const vencida = proposta?.status === "enviada" && proposta.validade < loaderData.hoje;
  const abertas = cobrancas.filter((c) => c.status === "aberta").length;
  const abas = useAbas(
    [{ id: "proposta", l: "Proposta" }, { id: "termo", l: "Termo" }, ...(dinheiro ? [{ id: "cobrancas", l: "Cobranças", n: abertas || undefined }, { id: "mensalidade", l: "Mensalidade" }] : [])],
    contrato && dinheiro ? "cobrancas" : "proposta",
  );
  const { aba } = abas;
  return (
    <>
      <Voltar to={loaderData.pedidos ? `/admin/briefing/${b.id}` : "/admin/financeiro"}>{loaderData.pedidos ? "Voltar para o pedido" : "Voltar para os pagamentos"}</Voltar>
      <AvisoCobranca />
      <h1 className="t2 mt-5">Proposta e pagamentos</h1>
      <p className="mt-3 break-words text-cinza">
        {b.empresa}, protocolo {b.protocolo}. Situação: {nomeNoPainel(b.status)}.
      </p>
      {!b.temConta && (
        <p className="mt-5 max-w-[46rem] border-l-8 border-verde bg-menta p-4">
          O cliente ainda não tem conta e não vê esta parte.{" "}
          {loaderData.clientes && loaderData.pedidos ? (
            <Link to={`/admin/briefing/${b.id}/cliente`} className="ligacao">
              Enviar o link de acesso
            </Link>
          ) : (
            "Peça o link de acesso a quem cuida das contas."
          )}
        </p>
      )}
      <Abas {...abas} rotulo="Partes da contratação" />

      <div className="mt-10 max-w-[64rem]">
        <Parte id="proposta" aba={aba}>
          <h2 className="t3">Proposta</h2>
          <div className="mt-4 empty:hidden">
            <Aviso ok={de("proposta").ok} />
          </div>
          {de("proposta").ok && loaderData.zap && (
            <div className="mt-4 grid max-w-[46rem] justify-items-start gap-4 border-2 border-preto p-6">
              <p>A proposta já aparece na área do cliente. Avise pelo WhatsApp também: a mensagem abre escrita, e você confere antes de enviar.</p>
              <BotaoZap endereco={loaderData.zap} className="mx-1">
                Avisar pelo WhatsApp
              </BotaoZap>
            </div>
          )}
          {proposta && (
            <div className="mt-5 bg-menta p-6">
              <p className="mb-6 font-semibold">
                {STATUS[proposta.status]}
                {proposta.status === "enviada" && (vencida ? `. Venceu em ${validadeLegivel(proposta)}: envie outra` : `. Vale até ${validadeLegivel(proposta)}`)}
              </p>
              <ResumoProposta p={proposta} />
            </div>
          )}
          {loaderData.indicado !== null && !contrato && (
            <p className="mt-5 max-w-[46rem] border-l-8 border-verde bg-menta p-4">
              Este cliente veio por indicação.{loaderData.indicado && ` Ele tem ${loaderData.indicado}. Escreva o valor cheio: o desconto sai sozinho e aparece para ele na proposta.`}
            </p>
          )}
          {!contrato && propoe && <NovaProposta key={proposta?.id ?? 0} inicial={inicial} visto={loaderData.visto} outra={Boolean(proposta)} erro={de("proposta").erro} ocupado={ocupado} />}
        </Parte>

        <Parte id="termo" aba={aba}>
          <h2 className="t3">Termo de trabalho</h2>
          {contrato ? (
            <>
              <p className="mt-3">Assinado por {contrato.nome}.</p>
              <details className="mt-4">
                <summary className={ABRE}>Ler o termo assinado</summary>
                <div className="mt-5 border-2 border-linha p-6">
                  <TextoContrato texto={contrato.texto} />
                  <ProvaAssinatura c={contrato} />
                </div>
              </details>
            </>
          ) : (
            <>
              {liberado ? (
                <p className="mt-3">O termo aparece para o cliente assim que ele aceitar a proposta.</p>
              ) : (
                <p className="mt-3 max-w-[46rem]">
                  A assinatura está desligada. O cliente pode aceitar a proposta, mas só assina depois que você completar e liberar o termo em{" "}
                  {ajustes}.
                </p>
              )}
              {previa && (
                <details className="mt-4">
                  <summary className={ABRE}>Ver como o termo fica neste pedido</summary>
                  <div className="mt-5 border-2 border-linha p-6">
                    <TextoContrato texto={previa} />
                  </div>
                </details>
              )}
            </>
          )}
        </Parte>

        {dinheiro && <Parte id="cobrancas" aba={aba}>
          <h2 className="t3">Cobranças</h2>
          {!temPix && (
            <p className="mt-4 max-w-[46rem] border-l-8 border-erro bg-menta p-4">
              Sem chave Pix, o cliente não vê como pagar. Cadastre em{" "}
              {ajustes}{" "}
              ou coloque um link de pagamento em cada cobrança.
            </p>
          )}
          {loaderData.credito > 0 && <p className="mt-4 max-w-[46rem] border-l-8 border-verde bg-menta p-4">Este cliente tem {reais(loaderData.credito)} de crédito por indicação. Abata em uma cobrança aberta.</p>}
          {cobrancas.length ? (
            <ul className="mt-4 border-t-2 border-preto">
              {cobrancas.map((c) => (
                <LinhaCobranca key={`${c.id}${c.status}`} c={c} recibo="/admin">
                  <AcoesCobranca c={c} credito={loaderData.credito} zap={loaderData.zaps[c.id]} />
                </LinhaCobranca>
              ))}
            </ul>
          ) : (
            <p className="mt-3 max-w-[46rem] text-cinza">Nenhuma ainda. A primeira parcela nasce quando o cliente assina, e a segunda quando ele aprova a prévia.</p>
          )}
          <details className="mt-5" open={Boolean(de("avulsa").erro) || undefined}>
            <summary className={ABRE}>Criar cobrança avulsa</summary>
            <Form key={cobrancas.length} method="post" preventScrollReset className="mt-5 grid gap-6 sm:grid-cols-2" noValidate>
              <input type="hidden" name="codigo" value={loaderData.codigo} />
              <Campo className="sm:col-span-2" rotulo="Do que é" name="descricao" maxLength={160} placeholder="Ex.: página extra de promoções" />
              <Campo rotulo="Valor" name="valor" inputMode="decimal" autoComplete="off" placeholder="150,00" />
              <Campo rotulo="Vencimento" name="vencimento" type="date" />
              <div className="flex flex-wrap items-center gap-5 pl-1 sm:col-span-2">
                <button name="acao" value="avulsa" className="btn btn-preto" disabled={ocupado}>
                  Criar cobrança
                </button>
                <Aviso erro={de("avulsa").erro} />
              </div>
            </Form>
          </details>
          <Aviso ok={de("avulsa").ok} />
        </Parte>}

        {dinheiro && <Parte id="mensalidade" aba={aba}>
          <h2 className="t3">Mensalidade</h2>
          <p className="mt-3 max-w-[46rem] text-cinza">
            {mensalidade?.ativa
              ? `Ligada: ${reais(mensalidade.valor)}, todo dia ${mensalidade.dia}. Cada cobrança aparece para o cliente 10 dias antes de vencer. Mudanças valem para as próximas.`
              : mensalidade
                ? "Parada. As cobranças já criadas continuam em Cobranças."
                : "Começa sozinha quando você muda o pedido para Concluído: a primeira vence um mês depois. Se preferir, ligue antes por aqui. Cada cobrança aparece para o cliente 10 dias antes de vencer."}
          </p>
          <Form key={JSON.stringify(mensalidade)} method="post" preventScrollReset className="mt-5 grid gap-6 sm:grid-cols-3" noValidate>
            <Campo rotulo="Valor por mês" name="valor" inputMode="decimal" autoComplete="off" defaultValue={campo(mensalidade?.valor ?? (proposta?.mensal || null))} placeholder="120,00" />
            <Campo rotulo="Dia do vencimento" name="dia" type="number" min={1} max={28} defaultValue={mensalidade?.dia ?? 10} />
            <Campo rotulo="Primeiro mês" name="inicio" type="month" defaultValue={mensalidade?.ativa ? mensalidade.inicio : proximoMes} placeholder="AAAA-MM" />
            <div className="flex flex-wrap items-center gap-6 pl-1 sm:col-span-3">
              <button name="acao" value="mensalidade" className="btn btn-preto" disabled={ocupado}>
                {mensalidade?.ativa ? "Salvar mensalidade" : "Ligar mensalidade"}
              </button>
              {mensalidade?.ativa && (
                <button name="acao" value="parar" className={`${ABRE} text-erro`} disabled={ocupado} onClick={pedeAntes({ titulo: "Parar a mensalidade?", texto: "Nenhuma cobrança nova é criada. As que já existem continuam.", sim: "Parar a mensalidade" })}>
                  Parar mensalidade
                </button>
              )}
              <Aviso {...de("mensalidade")} />
              <Aviso {...de("parar")} />
            </div>
          </Form>
        </Parte>}
      </div>
    </>
  );
}
