// Um pedido na área do cliente: situação, protótipo, recados, histórico e respostas do briefing.
import { useState } from "react";
import { data as resposta, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/pedido";
import { PainelEstimativa } from "~/components/Estimativa";
import { Andamento, Aviso, Conversa, Historico } from "~/components/Painel";
import { resumo } from "~/lib/briefing";
import { exigirCliente } from "~/lib/cliente.server";
import { escrever, eventosDe, idDoPedido, lerMensagens, mudarSituacao } from "~/lib/conversa.server";
import { avisarAgencia } from "~/lib/email.server";
import { situacao } from "~/lib/pedidos";
import { pegarBriefing } from "~/lib/store.server";

async function meuPedido(request: Request, protocolo: string) {
  const c = await exigirCliente(request);
  const id = await idDoPedido(protocolo, c.id);
  if (!id) throw resposta(null, { status: 404 });
  return id;
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const id = await meuPedido(request, params.protocolo);
  const [b, eventos, mensagens] = await Promise.all([pegarBriefing(id), eventosDe(id), lerMensagens({ briefing: id }, "cliente")]);
  if (!b) throw resposta(null, { status: 404 });
  // Só o que é do cliente: as anotações da agência e a origem da visita não saem do servidor.
  return { protocolo: b.protocolo, empresa: b.empresa, status: b.status, tipo: b.tipo, plano: b.plano, prototipo: b.prototipo, estimativa: b.estimativa, criadoEm: b.criadoEm, grupos: resumo(b.respostas), eventos, mensagens };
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
  if (acao === "aprovar" || acao === "ajustes") {
    const aprovou = acao === "aprovar";
    if (!aprovou && !texto) return falha("Escreva o que precisa mudar.");
    if (texto.length > 4000) return falha("O texto passou de 4000 caracteres. Encurte e envie de novo.");
    // Só vale se o protótipo ainda estiver esperando resposta (evita dois cliques ou tela antiga).
    if (!(await mudarSituacao(id, aprovou ? "parcela2" : "ajustes", "cliente", texto || "Protótipo aprovado.", "feedback"))) return falha("Este protótipo já foi respondido. Atualize a página.");
    void avisarAgencia(`${aprovou ? "Protótipo aprovado" : "Pedido de ajustes"}: ${params.protocolo}`, texto || "O cliente aprovou o protótipo.", painel);
    return { erro: null, acao };
  }
  throw resposta(null, { status: 400 });
}

function Prototipo({ url, espera, erro }: { url: string; espera: boolean; erro?: string | null }) {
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
          <Form method="post" onSubmit={(e) => !confirm("Aprovar este protótipo? O projeto segue para a entrega.") && e.preventDefault()}>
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
          {p.prototipo && <Prototipo url={p.prototipo} espera={p.status === "feedback"} erro={actionData && actionData.acao !== "escrever" ? actionData.erro : null} />}
          <section>
            <h2 className="t3 mb-5">Recados</h2>
            <Conversa mensagens={p.mensagens} eu="cliente" outro="Mídia Kest" vazio="Nenhum recado ainda. Use este espaço para tirar dúvidas sobre o pedido." />
          </section>
        </div>
        <aside className="grid min-w-0 content-start gap-12">
          <section>
            <h2 className="t3 mb-5">Histórico</h2>
            <Historico eventos={p.eventos} criadoEm={p.criadoEm} />
          </section>
          {p.estimativa && (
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
