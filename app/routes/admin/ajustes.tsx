// Dados que entram no termo de trabalho e no Pix, e a chave que libera a assinatura.
import { data, Form, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/ajustes";
import { Abas, Parte, useAbas } from "~/components/Abas";
import { Aviso, Campo } from "~/components/Painel";
import { pedeAntes } from "~/components/Pergunta";
import { exigir, sameOrigin } from "~/lib/auth.server";
import { gravarContratacao, lerContratacao } from "~/lib/contratacao.server";
import { MODELO, pendenciasContrato, type Contratacao } from "~/lib/contrato";
import { documentoLegivel, lerChavePix, lerDocumento, TIPOS_PIX } from "~/lib/financeiro";
import { apagarConfig, gravarConfig } from "~/lib/db.server";
import { avisarDono } from "~/lib/email.server";
import { anotar } from "~/lib/equipe.server";

export async function loader({ request }: Route.LoaderArgs) {
  await exigir(request, "ajustes");
  const c = await lerContratacao();
  return { c, faltam: pendenciasContrato(c) };
}

type Erros = Partial<Record<"documento" | "pixChave" | "pixNome" | "diasParcela", string>>;

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request, "ajustes");
  if (!sameOrigin(request)) throw data(null, { status: 403 });
  const f = await request.formData();
  const semErros: Erros = {};
  // O alerta só some quando o dono, pela conta principal, confirma.
  if (f.get("acao") === "pix-ok") {
    if (eu.id !== null) throw data(null, { status: 403 });
    await apagarConfig("pix_alerta");
    await anotar(eu, "Confirmou a mudança da chave Pix", "/admin/ajustes");
    throw redirect("/admin/ajustes");
  }
  if (f.get("acao") === "restaurar") {
    await gravarContratacao({ ...(await lerContratacao()), contrato: MODELO, liberado: false });
    await anotar(eu, "Voltou o termo ao modelo original", "/admin/ajustes");
    return data({ ok: "O modelo original voltou. A assinatura ficou desligada.", erro: "", erros: semErros });
  }
  const s = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  const erros: Erros = {};
  const documento = s("documento", 30);
  const doc = documento ? lerDocumento(documento) : "";
  if (doc === null) erros.documento = "Este CPF ou CNPJ não confere. Veja os números.";
  const pixTipo = s("pixTipo", 20);
  const chave = s("pixChave", 100);
  const pix = chave ? lerChavePix(pixTipo, chave) : "";
  if (pix === null) erros.pixChave = "Esta chave não confere com o tipo escolhido.";
  const pixNome = s("pixNome", 60);
  const pixCidade = s("pixCidade", 60);
  if (pix && (!pixNome || !pixCidade)) erros.pixNome = "Com a chave preenchida, informe também o nome e a cidade da conta.";
  const dias = s("diasParcela", 3);
  if (!/^\d{1,2}$/.test(dias) || Number(dias) < 1 || Number(dias) > 60) erros.diasParcela = "Use um número de 1 a 60.";
  if (Object.keys(erros).length) return data({ ok: "", erro: "Nada foi salvo. Corrija os campos marcados em vermelho.", erros }, { status: 400 });

  const novo: Contratacao = {
    liberado: false, nome: s("nome", 160), documento: doc ?? "", endereco: s("endereco", 300), foro: f.has("foro") ? s("foro", 120) : (await lerContratacao()).foro,
    pixTipo, pixChave: pix ?? "", pixNome, pixCidade, diasParcela: Number(dias),
    contrato: s("contrato", 60_000).replace(/\r\n/g, "\n"),
  };
  const quer = f.get("liberado") === "on";
  const falta = pendenciasContrato(novo).length > 0;
  novo.liberado = quer && !falta;
  const antes = await lerContratacao();
  await gravarContratacao(novo);
  await anotar(eu, antes.pixChave !== novo.pixChave ? "Mudou a chave Pix que recebe os pagamentos" : "Salvou os ajustes da agência", "/admin/ajustes");
  if (antes.pixChave !== novo.pixChave) {
    if (eu.id !== null) await gravarConfig("pix_alerta", { quem: eu.nome, em: new Date().toISOString(), antes: antes.pixChave, depois: novo.pixChave });
    void avisarDono("A chave Pix da agência mudou", `${eu.nome || "A conta principal"} mudou a chave que recebe os pagamentos. Se não foi você, corrija agora em Ajustes.`, "/admin/ajustes");
  }
  if (quer && falta) return data({ ok: "", erro: "Os dados foram salvos, mas a assinatura continua desligada. Veja no começo da página o que falta.", erros });
  return data({ ok: "Ajustes salvos", erro: "", erros });
}

const ABAS = [{ id: "agencia", l: "Dados da agência" }, { id: "pix", l: "Pix para receber" }, { id: "termo", l: "Termo de trabalho" }];
const Erro = ({ t }: { t?: string }) =>
  t ? (
    <p role="alert" className="mt-1.5 font-semibold text-erro">
      {t}
    </p>
  ) : null;

export default function Ajustes({ loaderData, actionData }: Route.ComponentProps) {
  const { c, faltam } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const e: Erros = actionData?.erros ?? {};
  const abas = useAbas(ABAS, undefined, actionData);
  const { aba } = abas;
  return (
    <>
      <h1 className="t2">Ajustes</h1>
      <p className="lide mt-4 text-cinza">Dados da agência para o termo de trabalho e para receber por Pix.</p>
      <div className={`mt-6 max-w-[48rem] p-6 ${c.liberado ? "bg-verde" : "bg-menta"}`}>
        <h2 className="t3">{c.liberado ? "A assinatura está liberada" : "A assinatura está desligada"}</h2>
        {c.liberado ? (
          <p className="mt-2">O cliente que aceita uma proposta já pode ler e assinar o termo.</p>
        ) : faltam.length ? (
          <>
            <p className="mt-2">Antes de liberar, falta:</p>
            <ul className="mt-2 list-[square] pl-5">
              {faltam.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2">Está tudo preenchido. Quando o texto estiver revisado, marque "Liberar a assinatura" e salve.</p>
        )}
      </div>

      <Abas {...abas} rotulo="Partes dos ajustes" />

      <Form method="post" preventScrollReset className="mt-10 grid max-w-[60rem] gap-10" noValidate>
        <Parte id="agencia" aba={aba} className="grid gap-6 sm:grid-cols-2">
          <h2 className="t3 sm:col-span-2">Agência no termo</h2>
          <Campo rotulo="Nome completo ou razão social" name="nome" defaultValue={c.nome} maxLength={160} />
          <div>
            <Campo rotulo="CPF ou CNPJ" name="documento" defaultValue={c.documento && documentoLegivel(c.documento).replace(/^\w+ /, "")} maxLength={30} aria-invalid={e.documento ? true : undefined} />
            <Erro t={e.documento} />
          </div>
          <Campo rotulo="Endereço" name="endereco" defaultValue={c.endereco} maxLength={300} />
          {c.contrato.includes("{{FORO}}") && <Campo rotulo="Cidade do foro" name="foro" defaultValue={c.foro} maxLength={120} placeholder="Ex.: Fortaleza, CE" ajuda="Onde uma disputa seria resolvida." />}
        </Parte>

        <Parte id="pix" aba={aba} className="grid gap-6 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <h2 className="t3">Pix para receber</h2>
            <p className="mt-2 max-w-[42rem] text-cinza">O site monta o QR code com o valor de cada cobrança. O dinheiro cai direto na conta desta chave, e você confirma o recebimento em Pagamentos.</p>
          </div>
          <label>
            <span className="mb-2 block font-semibold">Tipo da chave</span>
            <select name="pixTipo" defaultValue={c.pixTipo} className="entrada">
              {Object.entries(TIPOS_PIX).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <div>
            <Campo rotulo="Chave" name="pixChave" defaultValue={c.pixChave} maxLength={100} autoComplete="off" aria-invalid={e.pixChave ? true : undefined} />
            <Erro t={e.pixChave} />
          </div>
          <div>
            <Campo rotulo="Nome do dono da conta" name="pixNome" defaultValue={c.pixNome} maxLength={60} ajuda="Como aparece no banco. O cliente confere este nome antes de pagar." />
            <Erro t={e.pixNome} />
          </div>
          <Campo rotulo="Cidade da conta" name="pixCidade" defaultValue={c.pixCidade} maxLength={60} />
          <div>
            <Campo rotulo="Dias para pagar cada parcela" name="diasParcela" inputMode="numeric" defaultValue={c.diasParcela} maxLength={2} />
            <Erro t={e.diasParcela} />
          </div>
        </Parte>

        <Parte id="termo" aba={aba}>
          <h2 className="t3">Texto do termo de trabalho</h2>
          <p className="mt-2 max-w-[42rem] text-cinza">
            É o que o cliente lê e assina antes de o projeto começar. Você pode mudar o que quiser. As marcações entre chaves, como <strong className="text-preto">{"{{VALOR}}"}</strong>, são preenchidas
            sozinhas em cada pedido. Mudar o texto não altera termos já assinados.
          </p>
          <textarea key={c.contrato} name="contrato" aria-label="Texto do termo de trabalho" defaultValue={c.contrato} maxLength={60000} className="entrada mt-5 !field-sizing-fixed h-[30rem]" />
        </Parte>

        <div className="sticky bottom-0 z-10 max-lg:bottom-17 flex flex-wrap items-center gap-x-8 gap-y-3 border-t-2 border-preto bg-white py-4 pl-1">
          <label className="flex items-center gap-3 font-semibold">
            <input key={String(c.liberado)} type="checkbox" name="liberado" defaultChecked={c.liberado} className="h-5 w-5 accent-verde-escuro" />
            Liberar a assinatura
          </label>
          <button className="btn btn-preto" disabled={ocupado}>
            Salvar ajustes
          </button>
          <Aviso erro={ocupado ? "" : actionData?.erro} ok={ocupado ? "" : actionData?.ok} />
        </div>
      </Form>
      <Parte id="termo" aba={aba}>
      <Form method="post" preventScrollReset className="mt-10">
        <button name="acao" value="restaurar" className="py-2 font-semibold text-erro underline underline-offset-4" onClick={pedeAntes({ titulo: "Voltar ao modelo original?", texto: "O texto atual do termo se perde, e a assinatura fica desligada até você liberar de novo.", sim: "Trocar pelo modelo" })}>
          Voltar ao modelo original
        </button>
      </Form>
      </Parte>
    </>
  );
}
