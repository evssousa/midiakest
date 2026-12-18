import { data as resposta, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/detalhe";
import { CopiarPrompt } from "~/components/CopiarPrompt";
import { PainelEstimativa } from "~/components/Estimativa";
import { requireAdmin } from "~/lib/auth.server";
import { limpar, resumo, STATUS, type StatusId } from "~/lib/briefing";
import { dataHora } from "~/lib/datas";
import { calcular } from "~/lib/precos";
import { montarPrompt } from "~/lib/prompt";
import { apagarBriefing, atualizarBriefing, pegarBriefing, pegarPrecos } from "~/lib/store.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireAdmin(request);
  const b = await pegarBriefing(Number(params.id));
  if (!b) throw resposta(null, { status: 404 });
  // Sem simulação gravada (estava desligada no envio), mostra a conta com a tabela de hoje.
  const hoje = b.estimativa ? null : calcular(limpar(b.respostas), await pegarPrecos());
  return { b, estimativa: b.estimativa ?? hoje, deHoje: !b.estimativa, prompt: montarPrompt(b.respostas) };
}

export async function action({ request, params }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  const id = Number(params.id);
  if (f.get("acao") === "apagar") {
    await apagarBriefing(id);
    return redirect("/admin");
  }
  const status = String(f.get("status"));
  if (!(status in STATUS)) throw resposta(null, { status: 400 });
  await atualizarBriefing(id, status as StatusId, String(f.get("notas") ?? "").slice(0, 10_000));
  return { salvo: true };
}

const ORIGEM: Record<string, string> = { utm_source: "Rede", utm_medium: "Formato", utm_campaign: "Campanha", utm_content: "Anúncio", referencia: "Site de origem", entrada: "Primeira página" };

/** Número no formato do wa.me: acrescenta 55 quando a pessoa informou só DDD + número. */
function numeroWhats(s: string) {
  const n = s.replace(/\D/g, "").replace(/^0+/, "");
  return n.length <= 11 ? `55${n}` : n;
}

export default function Detalhe({ loaderData, actionData }: Route.ComponentProps) {
  const { b, estimativa, deHoje, prompt } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const origem = Object.entries(b.origem).filter(([, v]) => v);
  const ola = `Olá, ${b.nome.split(" ")[0]}! Aqui é da Mídia Kest. Recebemos o seu briefing ${b.protocolo} e queremos conversar sobre o projeto.`;
  return (
    <>
      <Link to="/admin" className="ligacao">
        Voltar para a lista
      </Link>
      <h1 className="t2 mt-5 break-words">{b.empresa}</h1>
      <p className="mt-2 text-cinza">
        Protocolo {b.protocolo}, recebido em {dataHora(b.criadoEm)}
      </p>
      <div className="mt-10 grid gap-12 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid content-start gap-8">
          {resumo(b.respostas).map((g) => (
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
        <aside className="grid min-w-0 content-start gap-8">
          <CopiarPrompt key={b.id} texto={prompt} />
          {estimativa && (
            <div className="escuro p-6">
              <PainelEstimativa
                e={estimativa}
                tipo={b.tipo}
                plano={b.plano}
                detalhes
                titulo={deHoje ? "Valor pela tabela de hoje" : "O que o cliente viu"}
                nota={deHoje ? "O cliente não viu este valor: a simulação não mostrou preço quando ele enviou." : "Valor calculado no envio. Mudar a tabela não altera este."}
              />
            </div>
          )}
          <div className="grid gap-4 bg-menta p-6">
            <h2 className="t3">Responder</h2>
            <a className="btn mx-1" target="_blank" rel="noreferrer" href={`https://wa.me/${numeroWhats(b.whatsapp)}?text=${encodeURIComponent(ola)}`}>
              Chamar no WhatsApp
            </a>
            <a className="ligacao break-all" href={`mailto:${b.email}?subject=${encodeURIComponent(`Seu briefing ${b.protocolo} na Mídia Kest`)}`}>
              {b.email}
            </a>
          </div>
          <Form method="post" className="grid gap-5">
            <label>
              <span className="mb-2 block font-bold">Situação</span>
              <select name="status" defaultValue={b.status} className="entrada">
                {Object.entries(STATUS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-2 block font-bold">Anotações (só você vê)</span>
              <textarea name="notas" defaultValue={b.notas} maxLength={10000} className="entrada" />
            </label>
            <div className="flex items-center gap-5 pl-1">
              <button className="btn btn-preto" disabled={ocupado}>
                Salvar
              </button>
              <span role="status" className="font-semibold text-verde-escuro">
                {actionData && "salvo" in actionData && !ocupado ? "Salvo" : ""}
              </span>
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
          <Form method="post" onSubmit={(e) => !confirm(`Apagar o briefing de ${b.empresa}? Não dá para desfazer.`) && e.preventDefault()}>
            <button name="acao" value="apagar" className="py-2 font-semibold text-erro underline underline-offset-4">
              Apagar este briefing
            </button>
          </Form>
        </aside>
      </div>
    </>
  );
}
