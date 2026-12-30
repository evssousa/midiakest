// Tabela de preços do orçamento. Campo vazio significa "sem preço": o briefing avisa que o valor vai na proposta.
import { data, Form, Link, useNavigation } from "react-router";
import { Abas, Parte, useAbas } from "~/components/Abas";
import type { Route } from "./+types/precos";
import { exigir, sameOrigin } from "~/lib/auth.server";
import { anotar } from "~/lib/equipe.server";
import { lerReais, normalizar, temPreco, TIPOS, type Preco, type Precos } from "~/lib/precos";
import { FAIXAS_PRODUTOS, RECURSOS } from "~/lib/recursos";
import { TIPO_LABEL } from "~/lib/site";
import { gravarPrecos, pegarPrecos } from "~/lib/store.server";

export async function loader({ request }: Route.LoaderArgs) {
  await exigir(request, "precos");
  const precos = await pegarPrecos();
  return { precos, pronta: temPreco(precos) };
}

type Erros = Record<string, string>;

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request, "precos");
  if (!sameOrigin(request)) throw data(null, { status: 403 });
  const f = await request.formData();
  const erros: Erros = {};
  const dinheiro = (nome: string) => {
    const v = lerReais(String(f.get(nome) ?? ""));
    if (v === undefined) erros[nome] = "Use só números. Exemplo: 1.500,00";
    return v ?? null;
  };
  const numero = (nome: string, max: number, podeVazio: boolean) => {
    const s = String(f.get(nome) ?? "").trim();
    if (!s && podeVazio) return null;
    if (!/^\d+$/.test(s) || Number(s) > max) erros[nome] = `Use um número inteiro de 0 a ${max}.`;
    return Number(s);
  };
  const linha = (p: string): Preco => ({ valor: dinheiro(`${p}.valor`), mensal: dinheiro(`${p}.mensal`), analise: f.get(`${p}.analise`) === "on", desativado: f.get(`${p}.desativado`) === "on" });
  const novo = {
    ativo: f.get("ativo") === "on",
    entradaPct: numero("entradaPct", 100, false),
    exclusivoPct: numero("exclusivoPct", 300, true),
    paginasInclusas: numero("paginasInclusas", 50, true),
    paginaExtra: dinheiro("paginaExtra"),
    tipos: Object.fromEntries(TIPOS.map((t) => [t, linha(`tipo.${t}`)])),
    recursos: Object.fromEntries(RECURSOS.map((r) => [r.v, linha(`rec.${r.v}`)])),
    produtos: Object.fromEntries(FAIXAS_PRODUTOS.map((l, i) => [l, dinheiro(`prod.${i}`)])),
  };
  const falha = (erro: string) => data({ salvo: false, erro, erros }, { status: 400 });
  if (Object.keys(erros).length) return falha("Nada foi salvo. Corrija os campos marcados em vermelho.");
  const precos = normalizar(novo);
  if (TIPOS.every((t) => precos.tipos[t].desativado)) return falha("Nada foi salvo. Deixe pelo menos um tipo de projeto ativado.");
  if (precos.ativo && !temPreco(precos)) return falha("Nada foi salvo. Para mostrar o orçamento, preencha o valor de pelo menos um tipo de projeto ativado.");
  await gravarPrecos(precos);
  await anotar(eu, precos.ativo ? "Salvou os preços, com o orçamento ligado" : "Salvou os preços, com o orçamento desligado", "/admin/precos");
  return data({ salvo: true, erro: "", erros });
}

const campo = (c: number | null) => (c === null ? "" : (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: c % 100 ? 2 : 0 }));

interface EntradaProps {
  nome: string;
  rotulo: string;
  valor: string;
  erros: Erros;
  visivel?: boolean;
  prefixo?: string;
}
function Entrada({ nome, rotulo, valor, erros, visivel, prefixo = "R$" }: EntradaProps) {
  const erro = erros[nome];
  return (
    <label className="block">
      <span className={visivel ? "mb-2 block font-semibold" : "mb-1 block text-[0.95rem] text-cinza md:sr-only"}>{rotulo}</span>
      <span className="flex items-center gap-2">
        {prefixo && <span className="text-cinza">{prefixo}</span>}
        <input name={nome} defaultValue={valor} inputMode="decimal" autoComplete="off" aria-invalid={erro ? true : undefined} aria-describedby={erro ? `${nome}-erro` : undefined} className="entrada !min-h-11 !py-2" />
      </span>
      {erro && (
        <span id={`${nome}-erro`} className="mt-1 block text-[0.95rem] font-semibold text-erro">
          {erro}
        </span>
      )}
    </label>
  );
}

const COLUNAS = "md:grid md:grid-cols-[minmax(0,1fr)_9rem_9rem_4.5rem_5.5rem] md:items-center md:gap-5";
function Linha({ id, nome, d, p, erros }: { id: string; nome: string; d?: string; p: Preco; erros: Erros }) {
  return (
    <div role="group" aria-label={nome} className={`group border-b border-linha py-4 max-md:grid max-md:grid-cols-2 max-md:gap-3 ${COLUNAS}`}>
      <div className="max-md:col-span-2 group-has-[.desativar:checked]:text-cinza group-has-[.desativar:checked]:line-through">
        <p className="font-semibold">{nome}</p>
        {d && <p className="text-[0.95rem] text-cinza">{d}</p>}
      </div>
      <Entrada nome={`${id}.valor`} rotulo="Valor" valor={campo(p.valor)} erros={erros} />
      <Entrada nome={`${id}.mensal`} rotulo="Por mês" valor={campo(p.mensal)} erros={erros} />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name={`${id}.analise`} defaultChecked={p.analise} className="h-5 w-5 accent-verde-escuro" />
        <span className="md:sr-only">Precisa de análise</span>
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name={`${id}.desativado`} defaultChecked={p.desativado} className="desativar h-5 w-5 accent-erro" />
        <span className="md:sr-only">Desativar</span>
      </label>
    </div>
  );
}
const Cabeca = () => (
  <div aria-hidden="true" className={`border-b-2 border-preto pb-2 text-[0.95rem] font-semibold max-md:hidden ${COLUNAS}`}>
    <span />
    <span>Valor</span>
    <span>Por mês</span>
    <span>Análise</span>
    <span>Desativar</span>
  </div>
);

const REGRAS = [
  ["Vazio", "sem preço. O briefing diz que o valor vai na proposta."],
  ["0", "aparece como incluído."],
  ["Análise", "nos recursos, o item fica fora da conta. No tipo de projeto, o valor vira “a partir de”."],
  ["Por mês", "só conta no site cuidado."],
  ["Desativar", "some do briefing, e o preço fica guardado. Tipo de projeto desativado também sai das listas de serviços do site."],
];

const GRUPOS = [...new Set(RECURSOS.map((r) => r.g))];
const ABAS = [{ id: "tipos", l: "Tipos de site" }, { id: "tamanho", l: "Páginas e produtos" }, { id: "formato", l: "Visual e site cuidado" }, ...GRUPOS.map((g) => ({ id: g, l: g }))];

export default function TelaPrecos({ loaderData, actionData }: Route.ComponentProps) {
  const p: Precos = loaderData.precos;
  const ocupado = useNavigation().state !== "idle";
  const erros: Erros = actionData?.erros ?? {};
  const abas = useAbas(ABAS, undefined, actionData);
  const { aba } = abas;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h1 className="t2">Preços</h1>
        <Link to="/admin/extras" className="ligacao inline-block py-2.5">
          Extras e indicação
        </Link>
      </div>
      <p className="lide mt-4 text-cinza">Estes valores formam o orçamento do briefing. {p.ativo ? "Ele está ligado: o cliente vê o valor total no fim, antes de enviar." : "Ele está desligado: só você vê."}</p>
      {loaderData.pronta && (
        <p className="mt-3">
          <Link to="/simular" className="ligacao">
            Ver a prévia do orçamento
          </Link>
        </p>
      )}
      <details className="mt-3 max-w-[48rem]">
        <summary className="py-2 font-semibold underline underline-offset-4">Como preencher</summary>
      <dl className="mt-2 grid gap-1.5 bg-menta p-6">
        {REGRAS.map(([t, d]) => (
          <div key={t}>
            <dt className="inline font-semibold">{t}: </dt>
            <dd className="inline">{d}</dd>
          </div>
        ))}
      </dl>
      </details>
      <Abas {...abas} rotulo="Partes da tabela" />

      <Form method="post" preventScrollReset className="mt-10 grid max-w-[60rem] gap-10" noValidate>
        <Parte id="tipos" aba={aba}>
          <h2 className="t3 mb-5">Tipo de projeto</h2>
          <Cabeca />
          {TIPOS.map((t) => (
            <Linha key={t} id={`tipo.${t}`} nome={TIPO_LABEL[t]} p={p.tipos[t]} erros={erros} />
          ))}
        </Parte>

        <Parte id="tamanho" aba={aba} className="grid gap-12">
        <section>
          <h2 className="t3">Páginas</h2>
          <p className="mt-2 text-cinza">Com um dos dois vazio, a quantidade de páginas não muda o valor.</p>
          <div className="mt-5 grid gap-5 sm:max-w-[32rem] sm:grid-cols-2">
            <Entrada visivel prefixo="" nome="paginasInclusas" rotulo="Páginas incluídas" valor={p.paginasInclusas === null ? "" : String(p.paginasInclusas)} erros={erros} />
            <Entrada visivel nome="paginaExtra" rotulo="Cada página a mais" valor={campo(p.paginaExtra)} erros={erros} />
          </div>
        </section>

        <section>
          <h2 className="t3">Quantidade de produtos da loja</h2>
          <p className="mt-2 text-cinza">Quanto somar ao valor da loja virtual.</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FAIXAS_PRODUTOS.map((l, i) => (
              <Entrada key={l} visivel nome={`prod.${i}`} rotulo={l} valor={campo(p.produtos[l])} erros={erros} />
            ))}
          </div>
        </section>
        </Parte>

        {GRUPOS.map((g) => (
          <Parte key={g} id={g} aba={aba}>
            <h2 className="t3 mb-5">{g}</h2>
            <Cabeca />
            {RECURSOS.filter((r) => r.g === g).map((r) => (
              <Linha key={r.v} id={`rec.${r.v}`} nome={r.l} d={r.d} p={p.recursos[r.v]} erros={erros} />
            ))}
          </Parte>
        ))}

        <Parte id="formato" aba={aba} className="grid gap-12">
        <section>
          <h2 className="t3">Visual exclusivo</h2>
          <div className="mt-5 sm:max-w-[24rem]">
            <Entrada visivel prefixo="%" nome="exclusivoPct" rotulo="Quanto soma" valor={p.exclusivoPct === null ? "" : String(p.exclusivoPct)} erros={erros} />
            <p className="mt-2 text-[0.95rem] text-cinza">Sobre o valor do tipo de projeto, para quem pede o desenho criado do zero. Páginas e recursos não entram nessa porcentagem.</p>
          </div>
        </section>
        <section>
          <h2 className="t3">Site cuidado</h2>
          <div className="mt-5 sm:max-w-[24rem]">
            <Entrada visivel prefixo="%" nome="entradaPct" rotulo="Entrada" valor={String(p.entradaPct)} erros={erros} />
            <p className="mt-2 text-[0.95rem] text-cinza">Parte do valor do projeto cobrada na entrada. Com 100, a entrada é igual ao valor do site entregue.</p>
          </div>
        </section>
        </Parte>

        <div className="sticky bottom-0 z-10 max-lg:bottom-17 flex flex-wrap items-center gap-x-8 gap-y-3 border-t-2 border-preto bg-white py-4 pl-1">
          <label className="flex items-center gap-3 font-semibold">
            <input type="checkbox" name="ativo" defaultChecked={p.ativo} className="h-5 w-5 accent-verde-escuro" />
            Mostrar o orçamento no fim do briefing
          </label>
          <button className="btn btn-preto" disabled={ocupado}>
            Salvar preços
          </button>
          <p role={actionData?.erro ? "alert" : "status"} className={`font-semibold ${actionData?.erro ? "text-erro" : "text-verde-escuro"}`}>
            {ocupado ? "" : actionData?.erro || (actionData?.salvo ? "Preços salvos" : "")}
          </p>
        </div>
      </Form>
    </>
  );
}
