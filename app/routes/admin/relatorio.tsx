// O relatório do mês que o cliente vê, e o registro do que foi feito no site.
import { data as resposta, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/relatorio";
import { Aviso, Campo } from "~/components/Painel";
import { RelatorioMes } from "~/components/Relatorio";
import { exigir } from "~/lib/auth.server";
import { ehData, hoje } from "~/lib/financeiro";
import { anotarTrabalho, apagarTrabalho, mesesDesde, relatorioDe } from "~/lib/relatorio.server";
import { listarSites } from "~/lib/sites.server";

async function site(id: string) {
  const s = (await listarSites()).find((x) => x.id === Number(id));
  if (!s) throw resposta(null, { status: 404 });
  return s;
}
export async function loader({ request, params }: Route.LoaderArgs) {
  await exigir(request, "sites");
  const s = await site(params.id);
  const meses = mesesDesde(s.criadoEm);
  const mes = new URL(request.url).searchParams.get("mes") ?? "";
  return { r: await relatorioDe(s, meses.includes(mes) ? mes : meses[0]), meses, hoje: hoje() };
}
export async function action({ request, params }: Route.ActionArgs) {
  const eu = await exigir(request, "sites");
  const s = await site(params.id);
  const f = await request.formData();
  if (f.get("acao") === "apagar") {
    await apagarTrabalho(s.id, Number(f.get("id")) || 0);
    return resposta({ erro: "", ok: "" });
  }
  const texto = String(f.get("texto") ?? "").trim().replace(/\s+/g, " ").slice(0, 400);
  const dia = String(f.get("dia") ?? "");
  if (!texto) return resposta({ erro: "Escreva o que foi feito.", ok: "" }, { status: 400 });
  if (!ehData(dia) || dia > hoje()) return resposta({ erro: "Escolha hoje ou uma data que já passou.", ok: "" }, { status: 400 });
  await anotarTrabalho(s.id, dia, texto, eu.nome);
  return resposta({ erro: "", ok: "Registrado" });
}
export default function RelatorioAdmin({ loaderData, actionData }: Route.ComponentProps) {
  const { r, meses } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const manuais = r.trabalhos.filter((t) => t.id > 0);
  return (
    <>
      <Link to="/admin/sites" className="ligacao print:hidden">
        Voltar para os sites
      </Link>
      <section className="mt-8 mb-14 max-w-[60rem] bg-menta p-6 print:hidden">
        <h2 className="t3">Registrar o que foi feito</h2>
        <p className="mt-2">O cliente lê este texto no relatório. Escreva do jeito que ele entende.</p>
        <Form key={manuais.length} method="post" className="mt-5 grid gap-5 sm:grid-cols-[1fr_12rem]" noValidate>
          <Campo rotulo="O que foi feito" name="texto" maxLength={400} autoComplete="off" placeholder="Ex.: trocamos as fotos da página inicial" />
          <Campo rotulo="Dia" name="dia" type="date" defaultValue={loaderData.hoje} max={loaderData.hoje} />
          <div className="flex flex-wrap items-center gap-5 pl-1 sm:col-span-2">
            <button className="btn btn-preto" disabled={ocupado}>
              Registrar
            </button>
            {!ocupado && <Aviso erro={actionData?.erro} ok={actionData?.ok} />}
          </div>
        </Form>
        {manuais.length > 0 && (
          <details className="mt-5">
            <summary className="py-1 font-semibold underline underline-offset-4">Apagar um registro deste mês</summary>
            <ul className="mt-3 grid gap-2">
              {manuais.map((t) => (
                <li key={t.id}>
                  <Form method="post" className="flex flex-wrap items-center gap-x-5">
                    <input type="hidden" name="id" value={t.id} />
                    <span className="min-w-0 break-words">{t.texto}</span>
                    <button name="acao" value="apagar" className="py-1 font-semibold text-erro underline underline-offset-4" disabled={ocupado}>
                      Apagar
                    </button>
                  </Form>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
      <RelatorioMes r={r} meses={meses} />
    </>
  );
}
