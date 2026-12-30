// O que o assistente sabe, as regras do dono e as perguntas que ficaram sem resposta.
import { data, Form, useNavigation } from "react-router";
import type { Route } from "./+types/assistente";
import { Abas, Parte, useAbas } from "~/components/Abas";
import { Aviso, Campo } from "~/components/Painel";
import { Duvidas } from "~/components/ui";
import { prontas, REGRAS_MAX } from "~/lib/ajuda";
import { gravarAjustes, lerAjustes, resumoAssistente, temChave, tirarDaLista } from "~/lib/assistente.server";
import { exigir } from "~/lib/auth.server";
import { anotar } from "~/lib/equipe.server";
import { data as dia } from "~/lib/datas";
import { foraDoSite, precosPublicos } from "~/lib/store.server";

export async function loader({ request }: Route.LoaderArgs) {
  await exigir(request, "assistente");
  const [ajustes, resumo, precos, fora] = await Promise.all([lerAjustes(), resumoAssistente(), precosPublicos(), foraDoSite()]);
  return { ajustes, resumo, chave: temChave(), sabe: prontas(ajustes.regras, Boolean(precos), fora.tipos).map(({ q, a }) => ({ q, a })) };
}

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request, "assistente");
  const f = await request.formData();
  const acao = String(f.get("acao") ?? "salvar");
  if (acao === "responder" || acao === "dispensar") {
    const id = Number(f.get("id")) || 0;
    const original = String(f.get("original") ?? "").trim();
    if (acao === "responder") {
      const q = String(f.get("pergunta") ?? "").replace(/\s+/g, " ").trim();
      // Linha em branco separa uma pergunta da outra: dentro da resposta ela sai.
      const a = String(f.get("resposta") ?? "").replace(/\r\n/g, "\n").replace(/\n\s*\n/g, "\n").trim();
      if (!q || !a) return data({ acao, id, ok: "", erro: "Escreva a pergunta e a resposta." }, { status: 400 });
      const antes = await lerAjustes();
      const regras = [antes.regras.trim(), `${q}\n${a}`].filter(Boolean).join("\n\n");
      if (regras.length > REGRAS_MAX) return data({ acao, id, ok: "", erro: `Suas respostas passaram de ${REGRAS_MAX} caracteres. Encurte esta ou apague uma antiga em "Suas respostas".` }, { status: 400 });
      await gravarAjustes({ ...antes, regras });
      await anotar(eu, `Ensinou o assistente a responder "${q.slice(0, 120)}"`, "/admin/assistente");
    }
    await tirarDaLista(original);
    return data({ acao, id: 0, ok: acao === "responder" ? "Resposta salva. O assistente já sabe responder." : "Pergunta tirada da lista.", erro: "" });
  }
  const regras = String(f.get("regras") ?? "").replace(/\r\n/g, "\n").trim();
  if (regras.length > REGRAS_MAX) return data({ acao, id: 0, ok: "", erro: `O texto passou de ${REGRAS_MAX} caracteres. Encurte e salve de novo.` }, { status: 400 });
  await gravarAjustes({ ia: f.get("ia") === "on", regras });
  await anotar(eu, "Salvou os ajustes do assistente", "/admin/assistente");
  return data({ acao, id: 0, ok: "Salvo", erro: "" });
}

export default function AssistenteAdmin({ loaderData, actionData }: Route.ComponentProps) {
  const { ajustes, resumo, chave, sabe } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const ligada = chave && ajustes.ia;
  const abas = useAbas([{ id: "perguntas", l: "Perguntas sem resposta", n: resumo.semResposta.length }, { id: "respostas", l: "Suas respostas" }, { id: "sabe", l: "O que ele já sabe" }]);
  const { aba } = abas;
  const daLista = !ocupado && actionData && actionData.acao !== "salvar" ? actionData : null;
  return (
    <>
      <h1 className="t2">Assistente</h1>
      <p className="lide mt-4 text-cinza">Responde às dúvidas no site e na área do cliente. O que ele não sabe vira um pedido de ajuda para você.</p>
      <div className={`mt-6 max-w-[48rem] p-6 ${ligada ? "bg-verde" : "bg-menta"}`}>
        <h2 className="t3">{ligada ? "A IA está ligada" : chave ? "A IA está desligada" : "Falta a chave da IA"}</h2>
        <p className="mt-2">
          {ligada
            ? "As respostas saem só do texto desta página. Se a cota grátis do dia acabar, entram as respostas prontas."
            : chave
              ? "O assistente responde só com as respostas prontas."
              : "Sem a chave do Gemini, o assistente responde só com as respostas prontas. Ela entra na configuração do servidor, com o nome GEMINI_API_KEY."}
        </p>
      </div>
      <p className="mt-6 text-cinza">
        {resumo.total === 0 ? "Nenhuma pergunta nas últimas 24 horas." : `Últimas 24 horas: ${resumo.total} ${resumo.total === 1 ? "resposta" : "respostas"}, ${resumo.ia} com IA e ${resumo.nenhuma} sem resposta.`}
      </p>

      <Abas {...abas} rotulo="Partes do assistente" />

      <Parte id="perguntas" aba={aba} className="mt-10 max-w-[60rem]">
        <h2 className="t3">Perguntas sem resposta</h2>
        <p className="mt-2 text-cinza">{resumo.semResposta.length ? "O que as pessoas perguntaram nos últimos 30 dias e o assistente não soube. Toque em Responder para ele aprender." : "Nenhuma nos últimos 30 dias."}</p>
        <div className="mt-4 empty:hidden">
          <Aviso ok={daLista?.ok} />
        </div>
        {resumo.semResposta.length > 0 && (
          <ul className="mt-6 border-t-2 border-preto">
            {resumo.semResposta.map((p) => (
              <li key={p.id} className="border-b border-linha py-5">
                <p className="text-lg font-semibold break-words">{p.pergunta}</p>
                <p className="text-[0.95rem] text-cinza">
                  {dia(p.criadoEm)}
                  {p.vezes > 1 && `, ${p.vezes} vezes`}
                </p>
                <Form method="post" preventScrollReset className="mt-3 grid gap-5" noValidate>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="original" value={p.pergunta} />
                  <details open={daLista?.id === p.id || undefined} className="group">
                    <summary className="btn btn-preto btn-p mx-1 list-none group-open:hidden [&::-webkit-details-marker]:hidden">Responder</summary>
                    <div className="grid gap-5">
                      <Campo rotulo="Pergunta" name="pergunta" defaultValue={p.pergunta.replace(/\s+/g, " ")} maxLength={500} autoComplete="off" ajuda="Pode escrever de um jeito mais claro." />
                      <label>
                        <span className="mb-2 block font-semibold">Sua resposta</span>
                        <textarea name="resposta" maxLength={2000} rows={3} className="entrada !min-h-24" />
                        <span className="mt-1.5 block text-[0.95rem] text-cinza">Qualquer visitante do site pode ler.</span>
                      </label>
                      <div className="flex flex-wrap items-center gap-5 pl-1">
                        <button name="acao" value="responder" className="btn btn-preto" disabled={ocupado}>
                          Salvar resposta
                        </button>
                        {daLista?.id === p.id && <Aviso erro={daLista.erro} />}
                      </div>
                    </div>
                  </details>
                  <button name="acao" value="dispensar" className="justify-self-start py-2 pl-1 text-[0.95rem] font-semibold underline underline-offset-4" disabled={ocupado}>
                    Tirar da lista sem responder
                  </button>
                </Form>
              </li>
            ))}
          </ul>
        )}
      </Parte>

      <Parte id="respostas" aba={aba} className="mt-10 max-w-[46rem]">
        <Form method="post" preventScrollReset className="grid min-w-0 content-start gap-6">
          <div>
            <h2 className="t3">Suas respostas</h2>
            <p className="mt-2 text-cinza">Escreva a pergunta em uma linha e a resposta na linha de baixo. Deixe uma linha em branco entre uma pergunta e outra. Elas valem mais do que as respostas do site, e qualquer visitante pode ler.</p>
          </div>
          <textarea
            key={ajustes.regras}
            name="regras"
            aria-label="Suas respostas"
            defaultValue={ajustes.regras}
            maxLength={REGRAS_MAX}
            className="entrada !field-sizing-fixed h-80"
            placeholder={"Vocês atendem aos sábados?\nEscreva aqui a sua resposta.\n\nQual é o horário de atendimento?\nEscreva aqui a sua resposta."}
          />
          <label className="flex items-center gap-3 font-semibold">
            <input key={String(ajustes.ia)} type="checkbox" name="ia" defaultChecked={ajustes.ia} className="h-5 w-5 accent-verde-escuro" />
            Usar a IA nas respostas
          </label>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pl-1">
            <button className="btn btn-preto" disabled={ocupado}>
              Salvar
            </button>
            {!ocupado && actionData?.acao === "salvar" && <Aviso erro={actionData.erro} ok={actionData.ok} />}
          </div>
        </Form>
      </Parte>

      <Parte id="sabe" aba={aba} className="mt-10 max-w-[60rem]">
        <h2 className="t3">O que o assistente já sabe responder</h2>
        <p className="mt-2 mb-6 text-cinza">Confira se está tudo certo. Para corrigir uma delas, escreva a mesma pergunta em "Suas respostas", com o texto novo.</p>
        <Duvidas itens={sabe} />
      </Parte>
    </>
  );
}
