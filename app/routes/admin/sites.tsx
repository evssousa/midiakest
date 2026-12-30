// Sites de clientes ligados ao painel: quem está no ar, ligar, desligar e a chave de cada um (docs/ecossistema.md).
import { useEffect } from "react";
import { data as resposta, Form, Link, useNavigation, useRevalidator, useSearchParams } from "react-router";
import type { Route } from "./+types/sites";
import { Abas, Parte, useAbas } from "~/components/Abas";
import { Copiar } from "~/components/Contratacao";
import { Aviso, Campo } from "~/components/Painel";
import { pedeAntes } from "~/components/Pergunta";
import { conferir, exigir, sameOrigin } from "~/lib/auth.server";
import { listarClientes } from "~/lib/cliente.server";
import { anotar } from "~/lib/equipe.server";
import { dataHora } from "~/lib/datas";
import { urlPrototipo } from "~/lib/pedidos";
import { versoesDoSite } from "~/lib/pecas";
import { lerReais, TIPOS } from "~/lib/precos";
import { absoluteUrl, TIPO_LABEL } from "~/lib/site";
import { adicionarExistente, apagarSite, criarSite, eventosDosSites, listarSites, mudarEndereco, mudarModo, pedidosSemSite, registrarMudancas, trocarChave, type SiteDaAgencia } from "~/lib/sites.server";

export async function loader({ request }: Route.LoaderArgs) {
  const { acessos } = await exigir(request, "sites");
  await registrarMudancas();
  const [sites, eventos, livres, clientes] = await Promise.all([listarSites(), eventosDosSites(), pedidosSemSite(), acessos.includes("clientes") ? listarClientes() : []]);
  return { sites, eventos, livres, clientes: clientes.map(({ id, nome, email }) => ({ id, nome, email })), cobra: acessos.includes("financeiro"), apaga: acessos.includes("apagar") };
}

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request, "sites");
  if (!sameOrigin(request)) throw resposta(null, { status: 403 });
  const f = await request.formData();
  const s = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  const acao = s("acao", 20);
  const id = Number(f.get("id")) || 0;
  const bom = (ok: string, variaveis = "") => resposta({ id, ok, erro: "", variaveis });
  const ruim = (erro: string, onde = id) => resposta({ id: onde, ok: "", erro, variaveis: "" }, { status: 400 });
  const env = (chave: string) => `MIDIAKEST_URL=${absoluteUrl("/").replace(/\/$/, "")} MIDIAKEST_CHAVE=${chave}`;
  const endereco = s("endereco", 300);
  const url = endereco ? urlPrototipo(endereco) : "";
  if (url === null) return ruim("Use um endereço completo, começando com https://");

  if (acao === "criar") {
    const briefingId = Number(f.get("pedido")) || null;
    const pedido = briefingId ? (await pedidosSemSite()).find((p) => p.id === briefingId) : null;
    if (briefingId && !pedido) return ruim("Este pedido já tem um site ligado.");
    const nome = pedido?.empresa || s("nome", 160);
    if (!nome) return ruim("Escolha um pedido ou escreva o nome do site.");
    const r = await criarSite({ briefingId, nome: nome.slice(0, 160), endereco: url });
    if (r) await anotar(eu, `Ligou o site ${nome} ao painel`, "/admin/sites");
    return r ? bom(`${nome} está no painel. Falta colocar as variáveis abaixo no servidor do site.`, env(r.chave)) : ruim("Este pedido já tem um site ligado.");
  }
  if (acao === "existente") {
    conferir(eu, "clientes");
    const nome = s("nome", 160);
    const tipo = s("tipo", 30);
    const dia = Number(s("dia", 2));
    const valor = eu.acessos.includes("financeiro") && s("mensal", 30) ? lerReais(s("mensal", 30)) : null;
    if (!Number(f.get("cliente"))) return ruim("Escolha o cliente.", -1);
    if (!nome || !url) return ruim("Escreva o nome e o endereço do site.", -1);
    if ((await listarSites()).some((x) => x.endereco === url)) return ruim("Este endereço já está no painel.", -1);
    if (valor === undefined) return ruim("Confira o valor da mensalidade. Exemplo: 120,00", -1);
    if (valor && (!Number.isInteger(dia) || dia < 1 || dia > 28)) return ruim("O dia do vencimento vai de 1 a 28.", -1);
    const r = await adicionarExistente({ clienteId: Number(f.get("cliente")), nome, endereco: url, tipo: (TIPOS as string[]).includes(tipo) ? tipo : "", mensal: valor ? { valor, dia } : null });
    if (!r) return ruim("Esta conta de cliente não existe mais.", -1);
    await anotar(eu, `Adicionou o site ${nome}, que já existia`, "/admin/sites");
    return resposta({ id: -1, ok: `${nome} já aparece na conta do cliente. Falta colocar as variáveis abaixo no servidor do site.`, erro: "", variaveis: env(r.chave) });
  }
  const site = (await listarSites()).find((x) => x.id === id);
  if (!site) throw resposta(null, { status: 404 });
  const FEITO: Record<string, string> = { desligar: "Tirou do ar o site", ligar: "Colocou no ar o site", auto: "Voltou ao automático o site", endereco: "Mudou o endereço do site", chave: "Trocou a chave do site", apagar: "Apagou do painel o site" };
  if (acao === "apagar") conferir(eu, "apagar");
  if (FEITO[acao]) await anotar(eu, `${FEITO[acao]} ${site.nome}`, "/admin/sites");
  switch (acao) {
    case "desligar":
      await mudarModo(id, "desligado", s("motivo", 300));
      return bom("Pedido enviado. O site sai do ar em até 1 minuto.");
    case "ligar":
      // Sem atraso, o automático já mantém o site no ar: não precisa de exceção.
      await mudarModo(id, site.atrasado ? "ligado" : "auto", s("motivo", 300));
      return bom("Pedido enviado. O site volta em até 1 minuto.");
    case "auto":
      await mudarModo(id, "auto", "");
      return bom("Controle automático ligado.");
    case "endereco":
      await mudarEndereco(id, url);
      return bom("Endereço salvo.");
    case "chave":
      return bom("Chave nova criada. A anterior não vale mais: troque no servidor do site.", env((await trocarChave(id))!));
    case "apagar":
      await apagarSite(id);
      return bom("");
  }
  throw resposta(null, { status: 400 });
}

const LINK = "py-2 font-semibold underline underline-offset-4";

function explicacao(s: SiteDaAgencia) {
  if (s.modo === "desligado") return "Você tirou este site do ar. Ele só volta quando você colocar.";
  if (s.modo === "ligado") return s.atrasado ? "Há mensalidade atrasada, mas você escolheu manter no ar." : "Você escolheu manter no ar, mesmo se a mensalidade atrasar.";
  if (s.atrasado) return "Saiu sozinho por falta de pagamento. Volta sozinho quando o pagamento for confirmado.";
  return s.briefingId ? "Automático: sai do ar se a mensalidade passar do prazo e volta quando for paga." : "Sem pedido ligado: este site só sai do ar se você tirar.";
}

/** Versões da Base Kest que o site usa. Só aparece em site que nasceu dela. */
function Versoes({ texto }: { texto: string }) {
  const pecas = versoesDoSite(texto);
  if (!pecas.length) return null;
  const antigas = pecas.filter((p) => p.nova);
  return (
    <div className="mt-2">
      {antigas.length ? (
        <p>
          <span className="font-semibold">Versão antiga:</span> {antigas.map((p) => `${p.nome} ${p.versao} (atual ${p.nova})`).join(", ")}.
        </p>
      ) : (
        <p className="text-cinza">Base Kest em dia.</p>
      )}
      <details className="mt-1">
        <summary className="py-2 font-semibold underline underline-offset-4">Ver as versões</summary>
        <ul className="mt-2 grid gap-1">
          {pecas.map((p) => (
            <li key={p.nome}>
              {p.nome} {p.versao}
              {p.proprio && ", só deste cliente: não atualiza"}
            </li>
          ))}
        </ul>
        {antigas.length > 0 && <p className="mt-2 text-cinza">Para atualizar, na Base Kest: npm run atualizar -- tudo e a pasta do site. Ele mostra o que muda antes de trocar.</p>}
      </details>
    </div>
  );
}

export default function Sites({ loaderData, actionData }: Route.ComponentProps) {
  const { sites, eventos, livres, clientes, cobra, apaga } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const pedido = useSearchParams()[0].get("pedido") ?? "";
  const { revalidate } = useRevalidator();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && revalidate(), 30_000);
    return () => clearInterval(t);
  }, [revalidate]);
  const retorno = (id: number) =>
    actionData?.id === id && !ocupado ? (
      <div className="grid gap-5">
        <Aviso erro={actionData.erro} ok={actionData.ok} />
        {actionData.variaveis && (
          <div className="max-w-[46rem] border-2 border-preto p-5">
            <p className="mb-4">Estas duas variáveis vão no servidor do site, uma por linha. A chave só aparece agora.</p>
            <div className="grid gap-6">
              {actionData.variaveis.split(" ").map((v) => (
                <Copiar key={v} rotulo={v.split("=")[0]} texto={v} botao="Copiar linha" />
              ))}
            </div>
          </div>
        )}
      </div>
    ) : null;
  const abas = useAbas([{ id: "sites", l: "Sites ligados", n: sites.length }, { id: "ligar", l: "Ligar um site" }, ...(clientes.length ? [{ id: "existente", l: "Adicionar um que já existe" }] : [])], sites.length ? "sites" : "ligar");
  const { aba } = abas;
  return (
    <>
      <h1 className="t2">Sites</h1>
      <p className="lide mt-4 max-w-[46rem] text-cinza">Os sites dos clientes perguntam a este painel, a cada minuto, se podem ficar no ar.</p>
      <Abas {...abas} rotulo="Partes dos sites" />

      <Parte id="sites" aba={aba}>
      {sites.length === 0 ? (
        <p className="mt-10 text-lg">Nenhum site ligado ainda.</p>
      ) : (
        <ul className="mt-10 border-t-2 border-preto">
          {sites.map((s) => {
            const historico = eventos.filter((e) => e.siteId === s.id);
            return (
              <li key={s.id} className="grid gap-5 border-b border-linha py-7">
                <div className="grid gap-x-8 gap-y-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
                  <div className="min-w-0">
                    <h2 className="t3 flex flex-wrap items-center gap-x-4 gap-y-2 break-words">
                      {s.nome}
                      <span className={`px-2.5 text-[0.95rem] leading-7 font-semibold tracking-normal ${s.ligado && !s.caiuEm ? "bg-verde" : "bg-erro text-white"}`}>{s.caiuEm ? "Não responde" : s.ligado ? "No ar" : "Fora do ar"}</span>
                    </h2>
                    {s.caiuEm && <p className="mt-2 font-semibold text-erro">O site não responde desde {dataHora(s.caiuEm)}. Veja o servidor dele.</p>}
                    <p className="mt-2">{explicacao(s)}</p>
                    <p className={`mt-1 ${s.conectado ? "text-cinza" : "font-semibold text-erro"}`}>
                      {s.conectado ? `Conectado, última pergunta em ${dataHora(s.vistoEm!)}.` : s.vistoEm ? `Sem contato desde ${dataHora(s.vistoEm)}. Ligar ou desligar aqui não chega até ele.` : "Ainda não conectou. Coloque as variáveis no servidor do site."}
                    </p>
                    <Versoes texto={s.pecas} />
                    <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                      {s.endereco && (
                        <a href={s.endereco} target="_blank" rel="noreferrer" className="ligacao break-all">
                          {s.endereco.replace(/^https:\/\/|\/$/g, "")}
                        </a>
                      )}
                      {s.briefingId && (
                        <Link to={`/admin/briefing/${s.briefingId}`} className="ligacao">
                          Pedido {s.protocolo}
                        </Link>
                      )}
                      <Link to={`/admin/sites/${s.id}/relatorio`} className="ligacao">
                        Relatório e o que foi feito
                      </Link>
                    </p>
                  </div>
                  {/* Com o site no ar, tirar é exceção: fica recolhido. */}
                  <details open={!s.ligado || s.modo !== "auto" || undefined} className="md:w-72">
                  <summary className="py-2 font-semibold underline underline-offset-4">{s.ligado ? "Tirar do ar" : "Colocar no ar"}</summary>
                  <Form key={`${s.modo}${s.ligado}`} method="post" preventScrollReset className="mt-3 grid gap-3">
                    <input type="hidden" name="id" value={s.id} />
                    <Campo rotulo="Motivo (só a equipe vê)" name="motivo" maxLength={300} autoComplete="off" />
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pl-1">
                      <button name="acao" value={s.ligado ? "desligar" : "ligar"} className="btn btn-preto" disabled={ocupado} onClick={s.ligado ? pedeAntes({ titulo: `Tirar ${s.nome} do ar?`, texto: "Ninguém consegue abrir o site até você colocar de volta.", sim: "Tirar do ar" }) : undefined}>
                        {s.ligado ? "Tirar do ar" : "Colocar no ar"}
                      </button>
                      {s.modo !== "auto" && (
                        <button name="acao" value="auto" className={LINK} disabled={ocupado}>
                          Voltar ao automático
                        </button>
                      )}
                    </div>
                  </Form>
                  </details>
                </div>
                {retorno(s.id)}
                <details>
                  <summary className="py-2 font-semibold underline underline-offset-4">Histórico, endereço e chave</summary>
                  <div className="mt-5 grid gap-8 md:grid-cols-2">
                    <ol className="grid content-start gap-3 border-l-4 border-verde pl-5">
                      {historico.map((e) => (
                        <li key={e.id}>
                          {e.texto}
                          <span className="block text-[0.95rem] text-cinza">
                            {dataHora(e.criadoEm)}
                            {e.autor === "automatico" ? ", automático" : ""}
                          </span>
                        </li>
                      ))}
                    </ol>
                    <Form method="post" preventScrollReset className="grid content-start gap-5">
                      <input type="hidden" name="id" value={s.id} />
                      <Campo rotulo="Endereço do site" name="endereco" type="url" defaultValue={s.endereco} placeholder="https://" maxLength={300} />
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pl-1">
                        <button name="acao" value="endereco" className="btn btn-preto" disabled={ocupado}>
                          Salvar endereço
                        </button>
                        <button name="acao" value="chave" className={LINK} disabled={ocupado} onClick={pedeAntes({ titulo: "Criar outra chave?", texto: "O site perde o contato com o painel até a chave nova ser colocada no servidor dele.", sim: "Criar outra chave" })}>
                          Trocar a chave
                        </button>
                        {apaga && <button name="acao" value="apagar" className={`${LINK} text-erro`} disabled={ocupado} onClick={pedeAntes({ titulo: `Apagar ${s.nome} do painel?`, texto: "O site fica como está e deixa de ser controlado por aqui.", sim: "Apagar do painel" })}>
                          Apagar do painel
                        </button>}
                      </div>
                    </Form>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
      </Parte>

      <Parte id="ligar" aba={aba} className="mt-10 max-w-[46rem]">
        <h2 className="t3">Ligar um site ao painel</h2>
        <p className="mt-2 text-cinza">Escolha o pedido para a mensalidade controlar o site sozinha. Para um site sem pedido, escreva só o nome.</p>
        <Form key={sites.length} method="post" preventScrollReset className="mt-6 grid gap-6 sm:grid-cols-2" noValidate>
          <label>
            <span className="mb-2 block font-semibold">Pedido</span>
            <select name="pedido" defaultValue={livres.some((p) => String(p.id) === pedido) ? pedido : ""} className="entrada">
              <option value="">Sem pedido</option>
              {livres.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.empresa} ({p.protocolo})
                </option>
              ))}
            </select>
          </label>
          <Campo rotulo="Nome, se não tiver pedido" name="nome" maxLength={160} />
          <Campo className="sm:col-span-2" rotulo="Endereço do site (opcional)" name="endereco" type="url" placeholder="https://" maxLength={300} />
          <div className="pl-1 sm:col-span-2">
            <button name="acao" value="criar" className="btn btn-preto" disabled={ocupado}>
              Ligar ao painel
            </button>
          </div>
        </Form>
        <div className="mt-6">{retorno(0)}</div>
      </Parte>

      {clientes.length > 0 && (
        <Parte id="existente" aba={aba} className="mt-10 max-w-[46rem]">
          <h2 className="t3">Adicionar um site que já existe</h2>
          <p className="mt-2 text-cinza">Para um site feito antes do painel. Ele aparece na conta do cliente como concluído, sem briefing, proposta nem termo.</p>
          <Form key={sites.length} method="post" preventScrollReset className="mt-6 grid gap-6 sm:grid-cols-2" noValidate>
            <label>
              <span className="mb-2 block font-semibold">Cliente</span>
              <select name="cliente" defaultValue="" className="entrada">
                <option value="">Escolha a conta</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome} ({c.email})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-2 block font-semibold">Tipo</span>
              <select name="tipo" defaultValue="institucional" className="entrada">
                {TIPOS.map((t) => (
                  <option key={t} value={t}>
                    {TIPO_LABEL[t]}
                  </option>
                ))}
              </select>
            </label>
            <Campo rotulo="Nome do site" name="nome" maxLength={160} />
            <Campo rotulo="Endereço" name="endereco" type="url" placeholder="https://" maxLength={300} />
            {cobra && <Campo rotulo="Mensalidade (opcional)" name="mensal" inputMode="decimal" autoComplete="off" placeholder="120,00" ajuda="Vazio: sem cobrança, e o site nunca sai do ar sozinho." />}
            {cobra && <Campo rotulo="Dia do vencimento" name="dia" type="number" min={1} max={28} defaultValue={10} ajuda="A primeira vence no mês que vem." />}
            <div className="pl-1 sm:col-span-2">
              <button name="acao" value="existente" className="btn btn-preto" disabled={ocupado}>
                Adicionar site
              </button>
            </div>
          </Form>
          <div className="mt-6">{retorno(-1)}</div>
        </Parte>
      )}
    </>
  );
}
