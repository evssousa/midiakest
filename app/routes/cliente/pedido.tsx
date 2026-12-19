// Um pedido na área do cliente: situação, protótipo, recados, histórico e respostas do briefing.
import { useState } from "react";
import { data as resposta, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/pedido";
import { LinhaCobranca, ResumoProposta } from "~/components/Contratacao";
import { PainelEstimativa } from "~/components/Estimativa";
import { Andamento, Aviso, Conversa, Historico } from "~/components/Painel";
import { resumo } from "~/lib/briefing";
import { exigirCliente } from "~/lib/cliente.server";
import { aprovarPrototipo, cobrancasDoPedido, contratoDe, lerContratacao, propostaAtual, responderProposta } from "~/lib/contratacao.server";
import { validadeLegivel, type Proposta } from "~/lib/contrato";
import { escrever, eventosDe, idDoPedido, lerMensagens, mudarSituacao } from "~/lib/conversa.server";
import { avisarAgencia } from "~/lib/email.server";
import { hoje, parcelas } from "~/lib/financeiro";
import { situacao } from "~/lib/pedidos";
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
  const [b, eventos, mensagens, proposta, contrato, cobrancas, ajustes, site] = await Promise.all([pegarBriefing(id), eventosDe(id), lerMensagens({ briefing: id }, "cliente"), propostaAtual(id), contratoDe(id), cobrancasDoPedido(id), lerContratacao(), siteDoPedido(id)]);
  if (!b) throw resposta(null, { status: 404 });
  // Só o que é do cliente: as anotações da agência e a origem da visita não saem do servidor.
  return {
    proposta: proposta?.status === "recusada" ? null : proposta,
    vencida: proposta?.status === "enviada" && proposta.validade < hoje(),
    // O motivo escrito pela agência não sai do painel.
    site: site ? { ligado: site.ligado, endereco: site.endereco, porAtraso: site.modo === "auto" && site.atrasado } : null,
    assinado: Boolean(contrato),
    contratoLiberado: ajustes.liberado,
    cobrancas: cobrancas.filter((c) => c.status !== "cancelada"),
    protocolo: b.protocolo, empresa: b.empresa, status: b.status, tipo: b.tipo, plano: b.plano, prototipo: b.prototipo, estimativa: b.estimativa, criadoEm: b.criadoEm, grupos: resumo(b.respostas), eventos, mensagens,
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  const id = await meuPedido(request, params.protocolo);
  const f = await request.formData();
  const texto = String(f.get("texto") ?? "").trim();
  const painel = `/admin/briefing/${id}`;
  const falha = (erro: string) => resposta({ erro, acao }, { status: 400 });
  const acao = String(f.get("acao"));

  if (acao === "escrever") {
    const erro = await escrever({ briefing: id }, "cliente", texto);
    if (erro) return falha(erro);
    void avisarAgencia(`Recado novo no pedido ${params.protocolo}`, texto, painel);
    return { erro: null, acao };
  }
  if (acao === "aceitar" || acao === "mudar") {
    const aceita = acao === "aceitar";
    if (!aceita && !texto) return falha("Escreva o que você quer mudar na proposta.");
    if (texto.length > 4000) return falha("O texto passou de 4000 caracteres. Encurte e envie de novo.");
    const erro = await responderProposta(id, Number(f.get("proposta")) || 0, aceita, texto);
    // Sem código de erro: a tela busca a proposta atual.
    if (erro) return { erro, acao };
    void avisarAgencia(`${aceita ? "Proposta aceita" : "Mudança na proposta"}: ${params.protocolo}`, texto || "O cliente aceitou a proposta.", `${painel}/contratacao`);
    return { erro: null, acao };
  }
  if (acao === "aprovar" || acao === "ajustes") {
    const aprovou = acao === "aprovar";
    if (!aprovou && !texto) return falha("Escreva o que precisa mudar.");
    if (texto.length > 4000) return falha("O texto passou de 4000 caracteres. Encurte e envie de novo.");
    // Só vale se o protótipo ainda estiver esperando resposta (evita dois cliques ou tela antiga).
    const valeu = aprovou ? await aprovarPrototipo(id, texto) : await mudarSituacao(id, "ajustes", "cliente", texto, "feedback");
    if (!valeu) return { erro: "Este protótipo já foi respondido.", acao };
    void avisarAgencia(`${aprovou ? "Protótipo aprovado" : "Pedido de ajustes"}: ${params.protocolo}`, texto || "O cliente aprovou o protótipo.", painel);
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

function Prototipo({ url, espera, parcela, erro }: { url: string; espera: boolean; parcela: number; erro?: string | null }) {
  const [ajustes, setAjustes] = useState(false);
  const ocupado = useNavigation().state !== "idle";
  return (
    <section className={espera ? "bg-verde p-[clamp(1.5rem,3vw,2.5rem)]" : "border-t-2 border-preto pt-5"}>
      <h2 className="t3">Protótipo</h2>
      <p className="mt-2">{espera ? "Abra no computador e no celular. Depois aprove ou conte o que mudar." : "Esta é a última versão que enviamos."}</p>
      <a href={url} target="_blank" rel="noreferrer" className={`btn mt-5 ml-1 ${espera ? "btn-preto" : ""}`}>
        Abrir o protótipo
      </a>
      {espera && !ajustes && (
        <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-4 border-t-2 border-preto pt-6">
          <Form method="post" onSubmit={(e) => !confirm(`Aprovar este protótipo? ${parcela ? `A segunda parcela, de ${reais(parcela)}, é gerada agora.` : "O projeto segue para a entrega."}`) && e.preventDefault()}>
            <button name="acao" value="aprovar" className="btn btn-linha ml-1" disabled={ocupado}>
              Aprovar
            </button>
          </Form>
          <button type="button" className="py-2 font-semibold underline underline-offset-4" onClick={() => setAjustes(true)}>
            Pedir ajustes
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

export default function Pedido({ loaderData, actionData }: Route.ComponentProps) {
  const p = loaderData;
  const s = situacao(p.status);
  const erro = (...acoes: string[]) => (actionData && acoes.includes(actionData.acao) ? actionData.erro : null);
  const pagar = p.cobrancas.filter((c) => c.status === "aberta");
  const decidir = p.status === "proposta" && p.proposta?.status === "enviada";
  return (
    <>
      <section className="escuro border-t border-grafite">
        <div className="caixa py-[clamp(2rem,5vw,4rem)]">
          <Link to="/cliente" className="ligacao">
            Todos os pedidos
          </Link>
          <p className="mt-8 text-nevoa">
            {p.empresa}, protocolo {p.protocolo}
          </p>
          <h1 className="t2 mt-2 max-w-[18ch] break-words">{s.l}</h1>
          <p className="lide mt-4 mb-10 text-nevoa">{s.txt}</p>
          <Andamento status={p.status} />
        </div>
      </section>
      <div className="caixa grid gap-14 py-14 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid min-w-0 content-start gap-14">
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
          {p.prototipo && <Prototipo url={p.prototipo} espera={p.status === "feedback"} parcela={p.assinado && p.proposta ? parcelas(p.proposta.valor)[1] : 0} erro={erro("aprovar", "ajustes")} />}
          <section>
            <h2 className="t3 mb-5">Recados</h2>
            <Conversa mensagens={p.mensagens} eu="cliente" outro="Mídia Kest" vazio="Nenhum recado ainda. Use este espaço para tirar dúvidas sobre o pedido." />
          </section>
        </div>
        <aside className="grid min-w-0 content-start gap-12">
          {p.site?.ligado && p.site.endereco && (
            <section className="border-t-2 border-preto pt-5">
              <h2 className="t3">Seu site está no ar</h2>
              <a href={p.site.endereco} target="_blank" rel="noreferrer" className="ligacao mt-3 inline-block break-all">
                {p.site.endereco.replace(/^https:\/\/|\/$/g, "")}
              </a>
            </section>
          )}
          <section>
            <h2 className="t3 mb-5">Histórico</h2>
            <Historico eventos={p.eventos} criadoEm={p.criadoEm} />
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
                <summary className="font-semibold">Ver a proposta aceita</summary>
                <div className="mt-5">
                  <ResumoProposta p={p.proposta} />
                </div>
              </details>
            </section>
          )}
          {p.estimativa && !p.proposta && (
            <div className="escuro p-6">
              <PainelEstimativa e={p.estimativa} tipo={p.tipo} plano={p.plano} detalhes nota="Valor da simulação no dia do envio. O valor final é o da proposta." />
            </div>
          )}
          <details className="border-t-2 border-preto pt-4">
            <summary className="font-semibold">Ver as respostas do briefing</summary>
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
          </details>
        </aside>
      </div>
    </>
  );
}
