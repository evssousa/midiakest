// Um pedido na área do cliente: em que pé está e o que fazer agora. Os outros assuntos ficam em pedido-parte.tsx.
import { useState } from "react";
import { data as resposta, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/pedido";
import { FormPergunta, Partes, type Parte } from "~/components/AreaCliente";
import { LinhaCobranca, ResumoProposta } from "~/components/Contratacao";
import { Andamento, Aviso, Campo } from "~/components/Painel";
import { exigirCliente } from "~/lib/cliente.server";
import { aprovarPrototipo, cobrancasDoPedido, contratoDe, lerContratacao, propostaAtual, responderProposta } from "~/lib/contratacao.server";
import { validadeLegivel, type Proposta } from "~/lib/contrato";
import { idDoPedido, mudarSituacao, recadosNovos } from "~/lib/conversa.server";
import { depoimentoDo, gravarDepoimento, retirarDepoimento, type Depoimento } from "~/lib/depoimentos.server";
import { avisarAgencia } from "~/lib/email.server";
import { extrasDoPedido, listarExtras } from "~/lib/extras.server";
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
  const [b, novas, proposta, contrato, cobrancas, ajustes, site, pedidos, depoimento, marcacoes, extras] = await Promise.all([pegarBriefing(id), recadosNovos(id), propostaAtual(id), contratoDe(id), cobrancasDoPedido(id), lerContratacao(), siteDoPedido(id), extrasDoPedido(id), depoimentoDo(id), marcacoesDo(id), listarExtras(true)]);
  if (!b) throw resposta(null, { status: 404 });
  // Só o que é do cliente: as anotações da agência e a origem da visita não saem do servidor.
  return {
    novas,
    proposta: proposta?.status === "recusada" ? null : proposta,
    vencida: proposta?.status === "enviada" && proposta.validade < hoje(),
    // O motivo escrito pela agência não sai do painel.
    site: site ? { ligado: site.ligado, endereco: site.endereco, porAtraso: site.modo === "auto" && site.atrasado } : null,
    assinado: Boolean(contrato),
    temExtras: pedidos.length > 0 || Boolean(contrato && b.status !== "cancelado" && extras.length),
    depoimento: b.status === "concluido" ? { nome: depoimento?.nome ?? b.nome, negocio: depoimento?.negocio ?? b.empresa, feito: depoimento } : null,
    // Comentários escritos na prévia que o cliente ainda não enviou.
    porEnviar: marcacoes.filter((m) => !m.enviada).length,
    contratoLiberado: ajustes.liberado,
    cobrancas: cobrancas.filter((c) => c.status !== "cancelada"),
    protocolo: b.protocolo, empresa: b.empresa, status: b.status, prototipo: b.prototipo, existente: Boolean(b.origem.existente),
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  const id = await meuPedido(request, params.protocolo);
  const f = await request.formData();
  const b = (await pegarBriefing(id))!;
  const texto = String(f.get("texto") ?? "").trim();
  const painel = `/admin/briefing/${id}`;
  const falha = (erro: string) => resposta({ erro, acao }, { status: 400 });
  const acao = String(f.get("acao"));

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
    if (!valeu) return { erro: "Esta prévia já foi respondida.", acao };
    void avisarAgencia(`${aprovou ? "Protótipo aprovado" : "Pedido de ajustes"}: ${params.protocolo}`, texto || "O cliente aprovou o protótipo.", painel, "desenvolver", b.responsavel);
    return { erro: null, acao };
  }
  throw resposta(null, { status: 400 });
}

function TelaProposta({ p, protocolo, vencida, erro }: { p: Proposta; protocolo: string; vencida: boolean; erro?: string | null }) {
  const [mudar, setMudar] = useState(false);
  const ocupado = useNavigation().state !== "idle";
  return (
    <section className="bg-verde p-[clamp(1.5rem,3vw,2.5rem)]">
      <h2 className="t3">Proposta</h2>
      <p className="mt-2 mb-7">{vencida ? `Esta proposta venceu em ${validadeLegivel(p)}. Escreva para a gente e enviamos outra.` : `Vale até ${validadeLegivel(p)}. Aceitar não gera cobrança: o próximo passo é ler e assinar o termo de trabalho.`}</p>
      <ResumoProposta p={p} />
      {vencida && (
        <Link to={`/cliente/pedido/${protocolo}/recados`} className="btn btn-preto mt-7 ml-1">
          Pedir uma proposta nova
        </Link>
      )}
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

function Previa({ url, protocolo, porEnviar, parcela, erro }: { url: string; protocolo: string; porEnviar: number; parcela: number; erro?: string | null }) {
  const [ajustes, setAjustes] = useState(false);
  const ocupado = useNavigation().state !== "idle";
  return (
    <section className="bg-verde p-[clamp(1.5rem,3vw,2.5rem)]">
      <h2 className="t3">A prévia do seu site</h2>
      <p className="mt-2">Abra e veja com calma, no celular e no computador. Para mudar algo, toque no ponto do site e escreva ali mesmo.</p>
      {porEnviar > 0 && (
        <p className="mt-5 bg-white p-4 font-semibold">
          {porEnviar === 1 ? "Você escreveu 1 comentário e ainda não enviou." : `Você escreveu ${porEnviar} comentários e ainda não enviou.`} Toque em "Abrir e comentar" e depois em "Enviar".
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3">
        <Link to={`/cliente/pedido/${protocolo}/revisar`} className="btn btn-preto ml-1">
          Abrir e comentar
        </Link>
        <a href={url} target="_blank" rel="noreferrer" className="py-2 font-semibold underline underline-offset-4">
          Abrir só o site
        </a>
      </div>
      {!ajustes ? (
        <div className="mt-7 border-t-2 border-preto pt-6">
          <p className="mb-4 font-semibold">Está tudo certo?</p>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <FormPergunta
              method="post"
              pergunta={{
                titulo: "Aprovar o seu site?",
                texto: `${porEnviar ? "Os comentários que você não enviou não serão feitos. " : ""}${parcela ? `Depois de aprovar, você recebe a cobrança da segunda parcela, de ${reais(parcela)}, e o site segue para a entrega.` : "Depois de aprovar, o site segue para a entrega."}`,
                sim: "Sim, aprovar",
              }}
            >
              <button name="acao" value="aprovar" className="btn btn-linha ml-1" disabled={ocupado}>
                Aprovar o site
              </button>
            </FormPergunta>
            <button type="button" className="py-2 font-semibold underline underline-offset-4" onClick={() => setAjustes(true)}>
              Pedir mudanças por texto
            </button>
          </div>
        </div>
      ) : (
        <Form method="post" className="mt-7 grid gap-4 border-t-2 border-preto pt-6">
          <label>
            <span className="mb-2 block font-semibold">O que precisa mudar?</span>
            <textarea name="texto" required autoFocus maxLength={4000} rows={5} className="entrada" placeholder="Ex.: na página inicial, trocar a foto e aumentar o telefone" />
          </label>
          <div className="flex flex-wrap items-center gap-7">
            <button name="acao" value="ajustes" className="btn btn-preto ml-1" disabled={ocupado}>
              Enviar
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

const NoAr = ({ endereco, protocolo }: { endereco: string; protocolo: string }) => (
  <section className="bg-menta p-[clamp(1.5rem,3vw,2.5rem)]">
    <h2 className="t3">Seu site está no ar</h2>
    <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3">
      {endereco && (
        <a href={endereco} target="_blank" rel="noreferrer" className="btn btn-preto ml-1">
          Abrir o meu site
        </a>
      )}
      <Link to={`/cliente/pedido/${protocolo}/relatorio`} className="ligacao py-2">
        Ver o relatório do mês
      </Link>
    </div>
    {endereco && <p className="mt-4 break-all text-cinza">{endereco.replace(/^https:\/\/|\/$/g, "")}</p>}
  </section>
);

export default function Pedido({ loaderData, actionData }: Route.ComponentProps) {
  const p = loaderData;
  const erro = (...acoes: string[]) => (actionData && acoes.includes(actionData.acao) ? actionData.erro : null);
  const pagar = p.cobrancas.filter((c) => c.status === "aberta");
  const s = situacaoDoCliente(p.status, { conferindo: conferindoTudo(pagar), semTermo: !p.contratoLiberado });
  const decidir = p.status === "proposta" && p.proposta?.status === "enviada";
  const assina = p.status === "assinatura" && !p.assinado && p.contratoLiberado;
  const previa = p.prototipo && p.status === "feedback";
  // Só o que depende do cliente agora. O resto fica nos botões, cada assunto na sua tela.
  const agora = Boolean(p.site || p.depoimento || decidir || assina || pagar.length || previa);
  const partes: Parte[] = [
    { to: "recados", l: "Recados", d: p.novas ? (p.novas === 1 ? "1 recado novo" : `${p.novas} recados novos`) : "Tirar dúvidas e mandar fotos ou textos", destaque: p.novas > 0 },
    ...(p.prototipo && !previa && p.status !== "concluido" ? [{ to: p.prototipo, l: "Ver a prévia do site", d: "A última versão que enviamos", fora: true }] : []),
    ...(p.temExtras ? [{ to: "extras", l: "Pedir algo a mais", d: "Extras com o preço de cada um" }] : []),
    ...(p.proposta?.status === "aceita" ? [{ to: "proposta", l: "Proposta e termo", d: "O que foi combinado e os valores" }] : []),
    ...(p.existente ? [] : [{ to: "respostas", l: "O que você pediu", d: "As suas respostas e o orçamento" }]),
    { to: "historico", l: "O que já aconteceu", d: "Cada etapa, com a data" },
  ];
  return (
    <>
      <section className="escuro border-t border-grafite">
        <div className="caixa pt-4 pb-9 md:py-[clamp(2rem,4vw,3.5rem)]">
          <Link to="/cliente" className="ligacao inline-block py-2.5 max-md:hidden">
            Voltar para o início
          </Link>
          <p className="text-nevoa md:mt-6">
            {p.empresa}, protocolo {p.protocolo}
          </p>
          <h1 className="t2 mt-2 max-w-[18ch] break-words">{p.existente && p.site && p.status === "concluido" ? (p.site.ligado ? "Site no ar" : "Site fora do ar") : s.l}</h1>
          <p className="lide mt-4 text-nevoa">{p.existente && p.status === "concluido" ? "Este site já está com a gente. Se precisar de algo, escreva nos recados ou fale com a gente em Ajuda." : s.txt}</p>
          {!p.existente && (
            <div className="mt-7 md:mt-10">
              <Andamento status={p.status} />
            </div>
          )}
        </div>
      </section>
      <div className={`caixa grid gap-10 py-10 md:py-14 ${agora ? "lg:grid-cols-[1.6fr_1fr] lg:gap-14" : ""}`}>
        {agora && (
          <div className="grid min-w-0 content-start gap-10">
            {p.site && !p.site.ligado && (
              <section className="border-2 border-erro p-[clamp(1.5rem,3vw,2.5rem)]">
                <h2 className="t3">Seu site está fora do ar</h2>
                <p className="mt-2">{p.site.porAtraso ? "A mensalidade passou do prazo. Depois do pagamento, o site volta sozinho." : "Se tiver dúvida, escreva nos recados."}</p>
                {p.site.porAtraso && (
                  <Link to="/cliente/financeiro" className="btn btn-preto mt-5 ml-1">
                    Ver o que pagar
                  </Link>
                )}
              </section>
            )}
            {p.site?.ligado && <NoAr endereco={p.site.endereco} protocolo={p.protocolo} />}
            {decidir && <TelaProposta key={p.proposta!.id} p={p.proposta!} protocolo={p.protocolo} vencida={p.vencida} erro={erro("aceitar", "mudar")} />}
            {assina && (
              <section className="bg-verde p-[clamp(1.5rem,3vw,2.5rem)]">
                <h2 className="t3">Termo de trabalho</h2>
                <p className="mt-2">Ele explica como trabalhamos. Leia com calma e assine por aqui mesmo. Você vai precisar do CPF ou CNPJ e da senha da sua conta.</p>
                <Link to={`/cliente/pedido/${p.protocolo}/termo`} className="btn btn-preto mt-5 ml-1">
                  Ler e assinar
                </Link>
              </section>
            )}
            {pagar.length > 0 && (
              <section>
                <h2 className="t3 mb-4">Para pagar</h2>
                <ul className="border-t-2 border-preto">
                  {pagar.map((c) => (
                    <LinhaCobranca key={c.id} c={c}>
                      <Link to={`/cliente/financeiro/${c.id}`} className={c.informadoEm ? "ligacao justify-self-start py-2" : "btn btn-preto mx-1 justify-self-start"}>
                        {c.informadoEm ? "Ver os dados" : "Pagar"}
                      </Link>
                    </LinhaCobranca>
                  ))}
                </ul>
              </section>
            )}
            {previa && <Previa url={p.prototipo} protocolo={p.protocolo} porEnviar={p.porEnviar} parcela={p.assinado && p.proposta ? parcelas(p.proposta.valor)[1] : 0} erro={erro("aprovar", "ajustes")} />}
            {p.depoimento && <Depoer d={p.depoimento} erro={erro("depoimento")} />}
          </div>
        )}
        <nav aria-label="Assuntos do pedido">
          <Partes itens={partes.map((x) => (x.fora ? x : { ...x, to: `/cliente/pedido/${p.protocolo}/${x.to}` }))} largo={!agora} />
        </nav>
      </div>
    </>
  );
}
