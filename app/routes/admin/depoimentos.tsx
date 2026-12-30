// Depoimentos dos clientes: ler e publicar no site os que foram autorizados.
import { data as resposta, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/depoimentos";
import { Voltar } from "~/components/Painel";
import { exigir } from "~/lib/auth.server";
import { data } from "~/lib/datas";
import { listarDepoimentos, publicarDepoimento } from "~/lib/depoimentos.server";
import { anotar } from "~/lib/equipe.server";

export async function loader({ request }: Route.LoaderArgs) {
  const { acessos } = await exigir(request, "clientes");
  return { lista: await listarDepoimentos(), pedidos: acessos.includes("pedidos") };
}
export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request, "clientes");
  const f = await request.formData();
  const id = Number(f.get("id")) || 0;
  const sim = f.get("acao") === "publicar";
  if (!(await publicarDepoimento(id, sim))) return resposta({ erro: "O cliente não autoriza mais a publicação." }, { status: 400 });
  await anotar(eu, sim ? "Publicou um depoimento no site" : "Tirou um depoimento do site", "/admin/depoimentos");
  return resposta({ erro: "" });
}
export default function Depoimentos({ loaderData, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <div className="max-w-[60rem]">
      <Voltar to="/admin/clientes">Voltar para os clientes</Voltar>
      <h1 className="t2 mt-5">Depoimentos</h1>
      <p className="lide mt-4 text-cinza">O cliente escreve quando o projeto é concluído. Os publicados aparecem na página inicial do site.</p>
      {actionData?.erro && (
        <p role="alert" className="mt-5 font-semibold text-erro">
          {actionData.erro}
        </p>
      )}
      {loaderData.lista.length === 0 ? (
        <p className="mt-8 bg-menta p-5">Nenhum ainda. O pedido de depoimento aparece sozinho para o cliente quando o projeto vai para Concluído.</p>
      ) : (
        <ul className="mt-10 border-t-2 border-preto">
          {loaderData.lista.map((d) => (
            <li key={d.briefingId} className="grid gap-3 border-b border-linha py-6">
              <blockquote className="max-w-[46rem] text-lg break-words whitespace-pre-line">{d.texto}</blockquote>
              <p>
                <strong>{d.nome}</strong>
                {d.negocio && `, ${d.negocio}`} <span className="text-cinza">em {data(d.criadoEm)}</span>
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <span className={`px-2.5 leading-7 font-semibold ${d.publicado ? "bg-verde" : "bg-menta"}`}>{d.publicado ? "No site" : d.autoriza ? "Autorizado, fora do site" : "Só para a agência"}</span>
                {d.autoriza && (
                  <Form method="post" preventScrollReset>
                    <input type="hidden" name="id" value={d.briefingId} />
                    <button name="acao" value={d.publicado ? "tirar" : "publicar"} className="py-2 font-semibold underline underline-offset-4" disabled={ocupado}>
                      {d.publicado ? "Tirar do site" : "Publicar no site"}
                    </button>
                  </Form>
                )}
                {loaderData.pedidos && (
                  <Link to={`/admin/briefing/${d.briefingId}`} className="ligacao">
                    Abrir o pedido
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
