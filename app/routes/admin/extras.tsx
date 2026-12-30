// Extras que o cliente compra sozinho e os valores da indicação.
import { data as resposta, Form, useNavigation } from "react-router";
import type { Route } from "./+types/extras";
import { Criar } from "~/components/Abas";
import { pedeAntes } from "~/components/Pergunta";
import { Aviso, Campo, Voltar } from "~/components/Painel";
import { exigir } from "~/lib/auth.server";
import { gravarConfig } from "~/lib/db.server";
import { anotar } from "~/lib/equipe.server";
import { apagarExtra, listarExtras, salvarExtra, type Extra } from "~/lib/extras.server";
import { lerIndicacao } from "~/lib/indicacoes.server";
import { lerReais, reais } from "~/lib/precos";

export async function loader({ request }: Route.LoaderArgs) {
  await exigir(request, "precos");
  const [extras, indicacao] = await Promise.all([listarExtras(), lerIndicacao()]);
  return { extras, indicacao };
}
export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request, "precos");
  const f = await request.formData();
  const s = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  const id = Number(f.get("id")) || 0;
  const acao = s("acao", 20);
  const bom = (ok: string) => resposta({ acao, id, ok, erro: "" });
  const ruim = (erro: string) => resposta({ acao, id, ok: "", erro }, { status: 400 });
  if (acao === "indicacao") {
    const pct = (k: string) => {
      const t = s(k, 6).replace(/\s|%/g, "").replace(",", ".");
      const n = t ? Number(t) : 0;
      return Number.isFinite(n) && n >= 0 && n <= 50 && Math.round(n * 10) === n * 10 ? n : null;
    };
    const [creditoPct, descontoPct, teto] = [pct("credito"), pct("desconto"), lerReais(s("teto", 30))];
    if (creditoPct === null || descontoPct === null) return ruim("As porcentagens vão de 0 a 50. Exemplo: 10");
    if (teto === undefined) return ruim("Confira o teto. Exemplo: 300,00");
    const ativo = f.get("ativo") === "on";
    if (ativo && !creditoPct && !descontoPct) return ruim("Para ligar, preencha pelo menos uma das duas porcentagens.");
    await gravarConfig("indicacao", { ativo, creditoPct, descontoPct, teto: teto ?? 0 });
    await anotar(eu, ativo ? `Ligou a indicação: ${creditoPct}% para quem indica e ${descontoPct}% para o indicado${teto ? `, até ${reais(teto)}` : ""}` : "Desligou a indicação", "/admin/extras");
    return bom(ativo ? "Indicação ligada" : "Indicação desligada");
  }
  if (acao === "apagar") {
    await apagarExtra(id);
    await anotar(eu, `Apagou o extra ${s("nome", 100)}`, "/admin/extras");
    return bom("");
  }
  const valor = lerReais(s("valor", 30));
  const e: Extra = { id, nome: s("nome", 100), descricao: s("descricao", 400), valor: valor ?? 0, ativo: f.get("ativo") === "on" };
  if (!e.nome) return ruim("Escreva o nome do extra.");
  if (!valor) return ruim("Confira o valor. Exemplo: 150,00");
  await salvarExtra(e);
  await anotar(eu, `Salvou o extra ${e.nome}: ${reais(valor)}${e.ativo ? "" : ", escondido"}`, "/admin/extras");
  return bom(id ? "Salvo" : "Extra criado");
}

const campo = (c?: number) => (c ? (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: c % 100 ? 2 : 0 }) : "");

function Editar({ e, retorno }: { e?: Extra; retorno?: { erro: string; ok: string } }) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <Form method="post" preventScrollReset className="grid gap-5 sm:grid-cols-[1fr_12rem]" noValidate>
      <input type="hidden" name="id" value={e?.id ?? 0} />
      <Campo rotulo="Nome" name="nome" defaultValue={e?.nome} maxLength={100} autoComplete="off" placeholder="Ex.: página a mais" />
      <Campo rotulo="Valor" name="valor" inputMode="decimal" autoComplete="off" defaultValue={campo(e?.valor)} placeholder="150,00" />
      <label className="sm:col-span-2">
        <span className="mb-2 block font-semibold">O que está incluído</span>
        <textarea name="descricao" defaultValue={e?.descricao} maxLength={400} rows={2} className="entrada !min-h-20" placeholder="O cliente lê antes de pedir" />
      </label>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pl-1 sm:col-span-2">
        <label className="flex items-center gap-3 font-semibold">
          <input type="checkbox" name="ativo" defaultChecked={e?.ativo ?? true} className="h-5 w-5 accent-verde-escuro" />
          Mostrar para os clientes
        </label>
        <button name="acao" value="salvar" className="btn btn-preto" disabled={ocupado}>
          {e ? "Salvar" : "Criar extra"}
        </button>
        {e && (
          <button name="acao" value="apagar" className="py-2 font-semibold text-erro underline underline-offset-4" disabled={ocupado} onClick={pedeAntes({ titulo: `Apagar "${e.nome}" da lista?`, texto: "O que já foi pedido continua valendo.", sim: "Apagar o extra" })}>
            Apagar
          </button>
        )}
        {!ocupado && <Aviso {...retorno} />}
      </div>
    </Form>
  );
}

export default function Extras({ loaderData, actionData }: Route.ComponentProps) {
  const { extras, indicacao } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const de = (id: number) => (actionData && actionData.acao !== "indicacao" && actionData.id === id ? actionData : undefined);
  return (
    <div className="max-w-[60rem]">
      <Voltar to="/admin/precos">Voltar para os preços</Voltar>
      <h1 className="t2 mt-5">Extras e indicação</h1>
      <section className="mt-10">
        <h2 className="t3">Extras</h2>
        <p className="mt-2 max-w-[46rem] text-cinza">Quem já assinou o termo vê esta lista no pedido e pede sozinho. A cobrança nasce na hora e, depois de paga, o extra vira tarefa para quem desenvolve.</p>
        {extras.length === 0 ? (
          <p className="mt-5 bg-menta p-5">Nenhum extra ainda. Enquanto a lista estiver vazia, o cliente não vê esta parte.</p>
        ) : (
          <ul className="mt-6 border-t-2 border-preto">
            {extras.map((e) => (
              <li key={JSON.stringify(e)} className="border-b border-linha py-4">
                <details open={Boolean(de(e.id)?.erro) || undefined}>
                  <summary className="py-1.5 text-lg font-semibold break-words">
                    {e.nome}, {reais(e.valor)}
                    {!e.ativo && <span className="font-normal text-cinza"> (escondido)</span>}
                  </summary>
                  <div className="mt-4">
                    <Editar e={e} retorno={de(e.id)} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
        <Criar key={extras.length} botao="Criar um extra" aberto={Boolean(de(0)?.erro)}>
          <Editar retorno={de(0)?.erro ? de(0) : undefined} />
        </Criar>
        <div className="mt-4">{!ocupado && <Aviso ok={de(0)?.ok} />}</div>
      </section>

      <section className="mt-16 border-t-2 border-preto pt-6">
        <h2 className="t3">Indicação</h2>
        <p className="mt-2 max-w-[46rem] text-cinza">
          Cada cliente ganha um endereço para mandar a quem ele quiser. O crédito dele nasce quando a pessoa indicada paga a primeira parcela, e o financeiro abate em uma cobrança. O desconto do indicado sai sozinho da proposta. As duas porcentagens são do valor do desenvolvimento, sem a mensalidade.
        </p>
        <Form key={JSON.stringify(indicacao)} method="post" preventScrollReset className="mt-6 grid gap-6 sm:grid-cols-2" noValidate>
          <Campo rotulo="Crédito para quem indica, em %" name="credito" inputMode="decimal" autoComplete="off" defaultValue={indicacao.creditoPct ? String(indicacao.creditoPct).replace(".", ",") : ""} placeholder="10" />
          <Campo rotulo="Desconto para o indicado, em %" name="desconto" inputMode="decimal" autoComplete="off" defaultValue={indicacao.descontoPct ? String(indicacao.descontoPct).replace(".", ",") : ""} placeholder="10" />
          <Campo rotulo="Teto de cada um" name="teto" inputMode="decimal" autoComplete="off" defaultValue={campo(indicacao.teto)} placeholder="300,00" ajuda="Vazio: sem limite." />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pl-1 sm:col-span-2">
            <label className="flex items-center gap-3 font-semibold">
              <input type="checkbox" name="ativo" defaultChecked={indicacao.ativo} className="h-5 w-5 accent-verde-escuro" />
              Mostrar para os clientes
            </label>
            <button name="acao" value="indicacao" className="btn btn-preto" disabled={ocupado}>
              Salvar indicação
            </button>
            {!ocupado && actionData?.acao === "indicacao" && <Aviso erro={actionData.erro} ok={actionData.ok} />}
          </div>
        </Form>
      </section>
    </div>
  );
}
