// Os assuntos de um pedido, um por tela: recados, extras, proposta e termo, respostas e histórico.
import { randomBytes } from "node:crypto";
import { data as resposta, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/pedido-parte";
import { FormPergunta } from "~/components/AreaCliente";
import { ResumoProposta } from "~/components/Contratacao";
import { PainelEstimativa } from "~/components/Estimativa";
import { Aviso, Conversa, Historico } from "~/components/Painel";
import { arquivosDo, ENVIO_GRANDE, lerFormulario } from "~/lib/arquivos.server";
import { resumo } from "~/lib/briefing";
import { exigirCliente } from "~/lib/cliente.server";
import { contratoDe, propostaAtual } from "~/lib/contratacao.server";
import { escrever, eventosDe, idDoPedido, lerMensagens, resumoMensagem } from "~/lib/conversa.server";
import { avisarAgencia } from "~/lib/email.server";
import { desistirExtra, extrasDoPedido, listarExtras, pedirExtra, type Extra, type ExtraPedido } from "~/lib/extras.server";
import { reais } from "~/lib/precos";
import { pegarBriefing } from "~/lib/store.server";

const TITULOS = { recados: "Recados", extras: "Pedir algo a mais", proposta: "Proposta e termo", respostas: "O que você pediu", historico: "O que já aconteceu" } as const;

async function meuPedido(request: Request, protocolo: string) {
  const c = await exigirCliente(request);
  const id = await idDoPedido(protocolo, c.id);
  const b = id && (await pegarBriefing(id));
  if (!b) throw resposta(null, { status: 404 });
  return b;
}

async function conteudo(parte: string, b: Awaited<ReturnType<typeof meuPedido>>) {
  const existente = Boolean(b.origem.existente);
  switch (parte) {
    case "recados":
      return { parte, existente, mensagens: await lerMensagens({ briefing: b.id }, "cliente") } as const;
    case "extras": {
      const [assinado, pedidos] = await Promise.all([contratoDe(b.id), extrasDoPedido(b.id)]);
      // O código impede que dois cliques gerem duas cobranças.
      return { parte, extras: assinado && b.status !== "cancelado" ? await listarExtras(true) : [], pedidos, codigo: randomBytes(8).toString("hex") } as const;
    }
    case "proposta": {
      const [proposta, contrato] = await Promise.all([propostaAtual(b.id), contratoDe(b.id)]);
      return { parte, proposta: proposta?.status === "aceita" ? proposta : null, assinado: Boolean(contrato) } as const;
    }
    case "respostas":
      return { parte, grupos: existente ? [] : resumo(b.respostas), estimativa: b.estimativa, tipo: b.tipo, plano: b.plano } as const;
    case "historico":
      return { parte, existente, eventos: await eventosDe(b.id), criadoEm: b.criadoEm } as const;
  }
  throw resposta(null, { status: 404 });
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const b = await meuPedido(request, params.protocolo);
  return { protocolo: b.protocolo, empresa: b.empresa, ...(await conteudo(params.parte, b)) };
}

export async function action({ request, params }: Route.ActionArgs) {
  const b = await meuPedido(request, params.protocolo);
  const f = await lerFormulario(request);
  if (!f) return resposta({ erro: ENVIO_GRANDE }, { status: 413 });
  const texto = String(f.get("texto") ?? "").trim();
  const painel = `/admin/briefing/${b.id}`;
  switch (f.get("acao")) {
    case "escrever": {
      const arquivos = arquivosDo(f);
      const erro = await escrever({ briefing: b.id }, "cliente", texto, "", arquivos);
      if (erro) return resposta({ erro }, { status: 400 });
      void avisarAgencia(`Recado novo no pedido ${b.protocolo}`, resumoMensagem(texto, arquivos.length), `${painel}/recados`, "recados", b.responsavel);
      return { erro: null };
    }
    case "extra": {
      const r = await pedirExtra(b.id, Number(f.get("extra")) || 0, Number(f.get("valor")) || 0, texto, String(f.get("codigo") ?? ""));
      if ("erro" in r) return resposta({ erro: r.erro }, { status: 400 });
      void avisarAgencia(`Extra pedido: ${r.nome}`, `${b.empresa}, pedido ${b.protocolo}. ${texto}`, `${painel}/contratacao`, "financeiro");
      return redirect(`/cliente/financeiro/${r.cobrancaId}`);
    }
    case "desistir":
      return (await desistirExtra(b.id, Number(f.get("id")) || 0)) ? { erro: null } : resposta({ erro: "Este extra já está em pagamento. Para desistir, escreva nos recados." }, { status: 400 });
  }
  throw resposta(null, { status: 400 });
}

function Extras({ extras, pedidos, codigo, erro }: { extras: readonly Extra[]; pedidos: readonly ExtraPedido[]; codigo: string; erro?: string | null }) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <div className="max-w-[46rem]">
      <p>{extras.length ? "Escolha o que quer somar ao seu projeto. O trabalho começa quando o pagamento é confirmado." : "Não há extras para pedir agora. Se quiser algo a mais, escreva nos recados."}</p>
      {pedidos.length > 0 && (
        <ul className="mt-6 grid gap-3" aria-label="Extras que você já pediu">
          {pedidos.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 bg-menta p-4">
              <span className="min-w-0">
                <span className="block font-semibold break-words">{x.nome}</span>
                {x.feitoEm ? "Pronto" : x.status === "paga" ? "Pago, estamos fazendo" : x.informado ? "Conferindo o pagamento" : `Falta pagar ${reais(x.valor)}`}
              </span>
              {x.status === "aberta" && !x.informado && (
                <FormPergunta method="post" pergunta={{ titulo: `Desistir de "${x.nome}"?`, texto: "A cobrança é cancelada, e você pode pedir de novo quando quiser.", sim: "Sim, desistir" }}>
                  <input type="hidden" name="id" value={x.id} />
                  <button name="acao" value="desistir" className="py-2 font-semibold underline underline-offset-4" disabled={ocupado}>
                    Desistir
                  </button>
                </FormPergunta>
              )}
            </li>
          ))}
        </ul>
      )}
      <Aviso erro={erro} />
      <div className="mt-6">
        {extras.map((e) => (
          <details key={e.id} className="duvida">
            <summary>
              {e.nome}, {reais(e.valor)}
            </summary>
            <div className="pb-6">
              {e.descricao && <p className="mb-5 whitespace-pre-line">{e.descricao}</p>}
              <FormPergunta method="post" className="grid gap-4" pergunta={{ titulo: `Pedir "${e.nome}"?`, texto: `Você recebe agora uma cobrança de ${reais(e.valor)}. Dá para desistir enquanto não pagar.`, sim: "Sim, quero" }}>
                <input type="hidden" name="extra" value={e.id} />
                <input type="hidden" name="valor" value={e.valor} />
                <input type="hidden" name="codigo" value={codigo} />
                <label>
                  <span className="mb-2 block font-semibold">Quer explicar melhor? (opcional)</span>
                  <textarea name="texto" maxLength={2000} rows={2} className="entrada !min-h-20" />
                </label>
                <button name="acao" value="extra" className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
                  Quero este
                </button>
              </FormPergunta>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

export default function ParteDoPedido({ loaderData: d, actionData }: Route.ComponentProps) {
  return (
    <div className="caixa py-8 md:py-12">
      <Link to={`/cliente/pedido/${d.protocolo}`} className="ligacao inline-block py-2.5">
        Voltar para o pedido
      </Link>
      <h1 className="t2 mt-4">{TITULOS[d.parte]}</h1>
      <p className="mt-3 mb-8 break-words text-cinza">
        {d.empresa}, protocolo {d.protocolo}
      </p>
      {d.parte === "recados" && (
        <div className="max-w-[60rem]">
          <Conversa anexos mensagens={d.mensagens} eu="cliente" outro="Mídia Kest" vazio={`Nenhum recado ainda. Use este espaço para tirar dúvidas ou mandar fotos e textos do ${d.existente ? "site" : "projeto"}.`} />
        </div>
      )}
      {d.parte === "extras" && <Extras extras={d.extras} pedidos={d.pedidos} codigo={d.codigo} erro={actionData?.erro} />}
      {d.parte === "proposta" &&
        (d.proposta ? (
          <>
            {d.assinado && (
              <Link to={`/cliente/pedido/${d.protocolo}/termo`} className="btn btn-preto mb-10 ml-1">
                Ver o termo assinado
              </Link>
            )}
            <ResumoProposta p={d.proposta} />
          </>
        ) : (
          <p className="text-cinza">A proposta aparece aqui depois que você aceitar.</p>
        ))}
      {d.parte === "respostas" && (
        <div className="grid gap-12 lg:grid-cols-2">
          <div className="grid content-start gap-8">
            {d.grupos.map((g) => (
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
            <p className="text-cinza">Algo mudou? Avise nos recados.</p>
          </div>
          {d.estimativa && (
            <div className="escuro self-start p-6 sm:p-8">
              <PainelEstimativa e={d.estimativa} tipo={d.tipo} plano={d.plano} detalhes explicar titulo="O orçamento do seu pedido" nota="Valor calculado no dia do envio. O valor que vale é o da proposta." />
            </div>
          )}
        </div>
      )}
      {d.parte === "historico" && <Historico eventos={d.eventos} criadoEm={d.criadoEm} briefing={!d.existente} />}
    </div>
  );
}
