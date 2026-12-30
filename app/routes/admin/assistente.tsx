// O que o assistente sabe, as regras do dono e as perguntas que ficaram sem resposta.
import { data, Form, useNavigation } from "react-router";
import type { Route } from "./+types/assistente";
import { Aviso } from "~/components/Painel";
import { Duvidas } from "~/components/ui";
import { prontas, REGRAS_MAX } from "~/lib/ajuda";
import { gravarAjustes, lerAjustes, resumoAssistente, temChave } from "~/lib/assistente.server";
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
  const regras = String(f.get("regras") ?? "").replace(/\r\n/g, "\n").trim();
  if (regras.length > REGRAS_MAX) return data({ ok: "", erro: `O texto passou de ${REGRAS_MAX} caracteres. Encurte e salve de novo.` }, { status: 400 });
  await gravarAjustes({ ia: f.get("ia") === "on", regras });
  await anotar(eu, "Salvou os ajustes do assistente", "/admin/assistente");
  return data({ ok: "Salvo", erro: "" });
}

export default function AssistenteAdmin({ loaderData, actionData }: Route.ComponentProps) {
  const { ajustes, resumo, chave, sabe } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const ligada = chave && ajustes.ia;
  return (
    <>
      <h1 className="t2">Assistente</h1>
      <p className="lide mt-4 text-cinza">Responde às dúvidas no site e na área do cliente. O que ele não sabe vira chamado para você.</p>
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

      <div className="mt-12 grid gap-14 lg:grid-cols-2">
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
            <Aviso erro={ocupado ? "" : actionData?.erro} ok={ocupado ? "" : actionData?.ok} />
          </div>
        </Form>
        <section className="min-w-0">
          <h2 className="t3">Perguntas sem resposta</h2>
          {resumo.semResposta.length === 0 ? (
            <p className="mt-2 text-cinza">Nenhuma nos últimos 30 dias.</p>
          ) : (
            <>
              <p className="mt-2 text-cinza">Dos últimos 30 dias. As que se repetem merecem uma resposta sua ao lado.</p>
              <ul className="mt-4 max-h-[28rem] overflow-y-auto border-t-2 border-preto">
                {resumo.semResposta.map((p) => (
                  <li key={p.id} className="flex justify-between gap-5 border-b border-linha py-3">
                    <span className="min-w-0 break-words">{p.pergunta}</span>
                    <time dateTime={p.criadoEm} className="shrink-0 text-cinza">
                      {dia(p.criadoEm)}
                    </time>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <section className="mt-16 max-w-[60rem]">
        <h2 className="t3">O que o assistente já sabe responder</h2>
        <p className="mt-2 mb-6 text-cinza">Confira se está tudo certo. Para corrigir uma delas, escreva a mesma pergunta em "Suas respostas", com o texto novo.</p>
        <Duvidas itens={sabe} />
      </section>
    </>
  );
}
