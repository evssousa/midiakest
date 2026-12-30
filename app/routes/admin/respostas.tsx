// Respostas prontas da equipe, usadas nos recados e nos pedidos de ajuda.
import { data as resposta, Form, useNavigation } from "react-router";
import type { Route } from "./+types/respostas";
import { Criar } from "~/components/Abas";
import { pedeAntes } from "~/components/Pergunta";
import { Aviso, Campo } from "~/components/Painel";
import { exigir } from "~/lib/auth.server";
import { TEXTO_MAX } from "~/lib/pedidos";
import { apagarResposta, listarRespostas, salvarResposta, type RespostaPronta } from "~/lib/respostas.server";

export async function loader({ request }: Route.LoaderArgs) {
  await exigir(request, "recados", "chamados");
  return { respostas: await listarRespostas() };
}
export async function action({ request }: Route.ActionArgs) {
  await exigir(request, "recados", "chamados");
  const f = await request.formData();
  const r = { id: Number(f.get("id")) || 0, titulo: String(f.get("titulo") ?? "").trim().slice(0, 80), texto: String(f.get("texto") ?? "").trim().replace(/\r\n/g, "\n").slice(0, TEXTO_MAX) };
  if (f.get("acao") === "apagar") {
    await apagarResposta(r.id);
    return resposta({ id: r.id, erro: "", ok: "" });
  }
  if (!r.titulo || !r.texto) return resposta({ id: r.id, erro: "Escreva o título e o texto.", ok: "" }, { status: 400 });
  await salvarResposta(r);
  return resposta({ id: r.id, erro: "", ok: r.id ? "Salva" : "Resposta criada" });
}

function Editar({ r, retorno }: { r?: RespostaPronta; retorno?: { erro: string; ok: string } }) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <Form method="post" preventScrollReset className="grid gap-5" noValidate>
      <input type="hidden" name="id" value={r?.id ?? 0} />
      <Campo rotulo="Título" name="titulo" defaultValue={r?.titulo} maxLength={80} autoComplete="off" />
      <label>
        <span className="mb-2 block font-semibold">Texto</span>
        <textarea name="texto" defaultValue={r?.texto} maxLength={TEXTO_MAX} rows={4} className="entrada" />
      </label>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pl-1">
        <button name="acao" value="salvar" className="btn btn-preto" disabled={ocupado}>
          {r ? "Salvar" : "Criar resposta"}
        </button>
        {r && (
          <button name="acao" value="apagar" className="py-2 font-semibold text-erro underline underline-offset-4" disabled={ocupado} onClick={pedeAntes({ titulo: `Apagar "${r.titulo}"?`, sim: "Apagar a resposta" })}>
            Apagar
          </button>
        )}
        {!ocupado && <Aviso {...retorno} />}
      </div>
    </Form>
  );
}
export default function Respostas({ loaderData, actionData }: Route.ComponentProps) {
  const de = (id: number) => (actionData?.id === id ? actionData : undefined);
  return (
    <div className="max-w-[60rem]">
      <h1 className="t2">Respostas prontas</h1>
      <p className="lide mt-4 text-cinza">Elas aparecem em cima do campo de resposta, para toda a equipe. Você revisa o texto antes de enviar.</p>
      <p className="mt-5 bg-menta p-5">
        Use <strong>{"{nome}"}</strong>, <strong>{"{empresa}"}</strong> e <strong>{"{protocolo}"}</strong>: o painel troca pelos dados da conversa.
      </p>
      <ul className="mt-10 border-t-2 border-preto">
        {loaderData.respostas.map((r) => (
          <li key={`${r.id}${r.titulo}${r.texto}`} className="border-b border-linha py-4">
            <details open={Boolean(de(r.id)?.erro) || undefined}>
              <summary className="py-1.5 text-lg font-semibold break-words">{r.titulo}</summary>
              <div className="mt-4">
                <Editar r={r} retorno={de(r.id)} />
              </div>
            </details>
          </li>
        ))}
      </ul>
      <section className="mt-12">
        <Criar key={loaderData.respostas.length} botao="Criar uma resposta" aberto={Boolean(de(0)?.erro)}>
          <Editar retorno={de(0)?.erro ? de(0) : undefined} />
        </Criar>
        <div className="mt-4">
          <Aviso ok={de(0)?.ok} />
        </div>
      </section>
    </div>
  );
}
