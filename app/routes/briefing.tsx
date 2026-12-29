import { useEffect, useMemo, useRef, useState } from "react";
import { data, Link, useFetcher, useSearchParams } from "react-router";
import type { Route } from "./+types/briefing";
import { CampoForm } from "~/components/CampoForm";
import { PainelEstimativa } from "~/components/Estimativa";
import { Marca } from "~/components/ui";
import { clientIp, sameOrigin } from "~/lib/auth.server";
import { clienteAtual, linkConvite } from "~/lib/cliente.server";
import { CAMPOS, errosDe, ETAPAS, limpar, resumo, visivel, type Respostas } from "~/lib/briefing";
import { avisarBriefing } from "~/lib/email.server";
import { lerIndicacao, porcento, quemIndicou } from "~/lib/indicacoes.server";
import { limite } from "~/lib/limite.server";
import { CAMPOS_ORIGEM, lerOrigem } from "~/lib/origem";
import { calcular, type Estimativa } from "~/lib/precos";
import { apagarRascunho, comRascunho, guardarRascunho } from "~/lib/rascunho";
import { seo } from "~/lib/seo";
import { criarBriefing, foraDoSite, precosPublicos } from "~/lib/store.server";
import type { Orcamento } from "./orcamento";

export async function loader({ request }: Route.LoaderArgs) {
  // Quem já tem conta não digita o contato de novo.
  const c = await clienteAtual(request).catch(() => null);
  const i = await lerIndicacao().catch(() => null);
  return { desconto: i?.ativo && i.descontoPct ? porcento(i.descontoPct, i.teto, " de desconto no desenvolvimento") : "", comValor: Boolean(await precosPublicos()), fora: await foraDoSite(), cliente: c && { nome: c.nome, email: c.email, whatsapp: c.whatsapp } };
}

export const meta = () => seo({ title: "Briefing", path: "/briefing", description: "Conte o que você precisa em cinco etapas e receba o orçamento do seu projeto. Não custa nada e não obriga a contratar." });

// ───────────── Envio ─────────────

/** `acesso`: onde a pessoa acompanha o pedido (a tela dele, ou a de criar a conta). */
type Resultado = { ok: true; protocolo: string; acesso?: string } | { ok: false; erro: string; erros?: Record<string, string> };

/** No máximo 6 briefings por hora do mesmo IP. */
const passouDoLimite = limite(6, 3600_000);

export async function action({ request }: Route.ActionArgs) {
  const falha = (status: number, erro: string, erros?: Record<string, string>) => data<Resultado>({ ok: false, erro, erros }, { status });
  if (!sameOrigin(request)) return falha(403, "Abra o briefing pelo site e envie de novo.");
  if (Number(request.headers.get("content-length") ?? 0) > 100_000) return falha(413, "O texto ficou grande demais. Encurte as respostas e envie de novo.");

  let corpo: { respostas?: unknown; origem?: unknown; aceite?: unknown; apelido?: unknown };
  try {
    corpo = (await request.json()) ?? {};
  } catch {
    return falha(400, "Não foi possível ler as respostas. Atualize a página e envie de novo.");
  }
  // Campo invisível para pessoas: se veio preenchido, é robô. Responde como sucesso e não grava.
  if (corpo.apelido) return data<Resultado>({ ok: true, protocolo: "MK000000" });

  const r = limpar(corpo.respostas, await foraDoSite());
  const erros = errosDe(CAMPOS, r);
  if (Object.keys(erros).length) return falha(400, "Faltou preencher alguma resposta.", erros);
  if (corpo.aceite !== true) return falha(400, "Marque que leu a política de privacidade para enviar.");
  if (passouDoLimite(clientIp(request))) return falha(429, "Recebemos muitos envios seguidos. Espere uma hora e tente de novo: as respostas ficam guardadas neste navegador.");

  const o = (corpo.origem && typeof corpo.origem === "object" ? corpo.origem : {}) as Record<string, unknown>;
  const origem: Record<string, string> = {};
  for (const k of CAMPOS_ORIGEM) if (typeof o[k] === "string") origem[k] = o[k].slice(0, 200);

  try {
    // O valor é refeito aqui, com a tabela do servidor: o que o navegador calculou não é aceito.
    const precos = await precosPublicos();
    const estimativa = precos && calcular(r, precos);
    const cliente = await clienteAtual(request).catch(() => null);
    const { id, protocolo } = await criarBriefing(r, origem, estimativa, cliente?.id, await quemIndicou(origem.indicacao, cliente?.id ?? null, String(r.email ?? "")));
    void avisarBriefing(id, r, protocolo, estimativa);
    // Sem o link, o pedido continua gravado: a agência consegue gerar outro no painel.
    const acesso = cliente ? `/cliente/pedido/${protocolo}` : await linkConvite(id).catch(() => undefined);
    return data<Resultado>({ ok: true, protocolo, acesso });
  } catch (err) {
    console.error("[briefing] não gravou:", (err as Error).message);
    return falha(500, "O briefing não foi gravado. Suas respostas estão guardadas neste navegador: tente de novo em alguns minutos.");
  }
}

// ───────────── Página ─────────────

const ALVO: Record<string, string> = { landing: "da sua landing page", loja: "da sua loja", sistema: "do seu sistema", outro: "do seu projeto" };
/** O tempo mínimo da tela "Calculando", igual ao da barra em app.css (.conta). */
const ESPERA = 2600;

async function pedirOrcamento(r: Respostas): Promise<Orcamento> {
  try {
    // Só o que entra na conta: o contato não sai daqui antes de a pessoa enviar.
    const { tipo, visual, paginas, produtos, recursos } = r;
    const res = await fetch("/briefing/orcamento", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo, visual, paginas, produtos, recursos }), signal: AbortSignal.timeout(12_000) });
    return (await res.json()) as Orcamento;
  } catch {
    return { ok: false };
  }
}

export default function BriefingPagina({ loaderData }: Route.ComponentProps) {
  const { comValor, fora, cliente, desconto } = loaderData;
  const [indicado, setIndicado] = useState(false);
  const [params] = useSearchParams();
  const [r, setR] = useState<Respostas>(() => limpar({ tipo: params.get("tipo"), plano: params.get("plano"), empresa: params.get("empresa"), visual: params.get("visual"), modelo: params.get("modelo") }, fora));
  const [n, setN] = useState(0);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aceite, setAceite] = useState(false);
  const [apelido, setApelido] = useState("");
  const [pronto, setPronto] = useState(false);
  const [enviado, setEnviado] = useState<{ protocolo: string; acesso?: string } | null>(null);
  const [aviso, setAviso] = useState("");
  /** Já chegou na revisão uma vez: dali em diante, cada etapa volta direto para ela. */
  const [revisou, setRevisou] = useState(false);
  const [calculando, setCalculando] = useState(false);
  const [orcamento, setOrcamento] = useState<Orcamento | null>(null);
  /** Sair da tela no meio da conta descarta a resposta que ainda vai chegar. */
  const conta = useRef(0);
  const fetcher = useFetcher<Resultado>();
  const titulo = useRef<HTMLHeadingElement>(null);
  const ocupado = fetcher.state !== "idle";
  const revisao = n === ETAPAS.length;
  const etapa = ETAPAS[n];

  useEffect(() => {
    setR((a) => {
      const s = limpar(comRascunho(a), fora);
      return { ...s, nome: s.nome || cliente?.nome || "", email: s.email || cliente?.email || "", whatsapp: s.whatsapp || cliente?.whatsapp || "" };
    });
    setPronto(true);
    setIndicado(Boolean(lerOrigem().indicacao));
  }, []);
  useEffect(() => {
    if (pronto && !enviado) guardarRascunho(r);
  }, [r, pronto, enviado]);
  // Sem as respostas que deixaram de valer depois de trocar o tipo.
  const limpo = useMemo(() => limpar(r, fora), [r, fora]);

  const irPara = (i: number) => {
    conta.current++;
    setCalculando(false);
    setN(i);
    setAviso("");
    requestAnimationFrame(() => {
      titulo.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  };
  const focarErro = (e: Record<string, string>) =>
    requestAnimationFrame(() => {
      const el = document.getElementById(`campo-${Object.keys(e)[0]}`);
      const alvo = el?.tagName === "FIELDSET" ? el.querySelector("input") : el;
      alvo?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
    });

  /** Abre a primeira etapa que tem erro. */
  const mostrarErros = (e: Record<string, string>) => {
    setErros(e);
    irPara(Math.max(0, ETAPAS.findIndex((x) => x.campos.some((c) => e[c.id]))));
    focarErro(e);
  };

  useEffect(() => {
    const d = fetcher.data;
    if (!d || fetcher.state !== "idle") return;
    if (d.ok) {
      setEnviado(d);
      apagarRascunho();
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "instant" });
        titulo.current?.focus({ preventScroll: true });
      });
      return;
    }
    if (d.erros && Object.keys(d.erros).length) mostrarErros(d.erros);
    setAviso(d.erro);
  }, [fetcher.data, fetcher.state]);

  const avancar = () => {
    const e = errosDe(etapa.campos, r);
    setErros(e);
    if (Object.keys(e).length) return focarErro(e);
    if (n + 1 < ETAPAS.length) return irPara(n + 1);
    void revisar();
  };
  /** Vai para o fim. Com o orçamento ligado, calcula de novo com as respostas de agora. */
  const revisar = async () => {
    const e = errosDe(CAMPOS, limpo);
    if (Object.keys(e).length) return mostrarErros(e);
    setErros({});
    irPara(ETAPAS.length);
    setRevisou(true);
    if (!comValor) return;
    const vez = conta.current;
    setCalculando(true);
    const [o] = await Promise.all([pedirOrcamento(limpo), new Promise((ok) => setTimeout(ok, ESPERA))]);
    if (vez !== conta.current) return;
    setOrcamento(o);
    setCalculando(false);
    requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
  };
  const enviar = () => {
    if (ocupado) return;
    if (!aceite) return setAviso("Marque que leu a política de privacidade para enviar.");
    setAviso("");
    void fetcher.submit(JSON.stringify({ respostas: limpo, origem: lerOrigem(), aceite, apelido }), { method: "post", encType: "application/json" });
  };

  if (enviado)
    return (
      <section className="escuro">
        <div className="caixa faixa grid justify-items-start gap-7">
          <Marca className="h-24 w-auto" entra />
          <h1 ref={titulo} tabIndex={-1} className="t1 max-w-[16ch] outline-none">
            Pedido recebido
          </h1>
          <p className="lide text-nevoa">
            O seu protocolo é <strong className="text-verde">{enviado.protocolo}</strong>. {cliente ? "O pedido já está na sua área." : "Agora crie uma senha para acompanhar o pedido, ver a prévia do site e trocar recados com a gente."}
          </p>
          <div className="flex flex-wrap gap-5 pl-1">
            {enviado.acesso && (
              <Link to={enviado.acesso} className="btn">
                {cliente ? "Ver o meu pedido" : "Criar a minha conta"}
              </Link>
            )}
            {!enviado.acesso && (
              <Link to="/ajuda#pessoa" className="btn">
                Pedir o acesso à agência
              </Link>
            )}
          </div>
        </div>
      </section>
    );

  const fim = comValor ? "Orçamento" : "Revisão";
  const passos = [...ETAPAS.map((e) => e.curto), fim];
  const alterando = revisou && !revisao;
  const estimativa: Estimativa | null = orcamento?.ok ? orcamento.e : null;
  const botaoAlterar = (
    <button type="button" className="ligacao py-2" onClick={() => irPara(0)}>
      Alterar as respostas
    </button>
  );
  return (
    <div className="grid lg:grid-cols-[22rem_1fr]">
      <aside className="escuro px-5 py-6 lg:px-10 lg:py-14">
        <div className="lg:sticky lg:top-32">
        <p className="text-xl font-semibold max-lg:sr-only">Seu pedido</p>
        <p className="mt-3 text-nevoa max-lg:hidden [@media(max-height:46rem)]:hidden">As respostas ficam salvas neste navegador até você enviar.{comValor && " No fim, você vê o orçamento."}</p>
        {indicado && desconto && <p className="mt-4 border-l-4 border-verde pl-4 max-lg:mt-0 max-lg:mb-4">Você veio por indicação. Se ela for confirmada, a proposta sai com {desconto}.</p>}
        <ol className="flex gap-1.5 lg:mt-8 lg:grid lg:gap-1" aria-label="Etapas">
          {passos.map((p, i) => (
            <li key={p} className="max-lg:flex-1">
              <button
                type="button"
                disabled={i === n || (i > n && !revisou)}
                aria-current={i === n ? "step" : undefined}
                aria-label={`Etapa ${i + 1}: ${p}`}
                onClick={() => (i === ETAPAS.length ? void revisar() : irPara(i))}
                className="group flex w-full items-center gap-4 py-2 text-left font-semibold lg:py-1.5 text-nevoa disabled:cursor-default aria-[current]:text-white max-lg:justify-center"
              >
                <span className={`block h-3 -skew-x-[14deg] transition-all max-lg:w-full lg:h-5 ${i < n ? "bg-verde lg:w-5" : i === n ? "bg-white lg:w-10" : "bg-[#3a453e] lg:w-5"}`} />
                <span className="group-enabled:underline max-lg:hidden">{p}</span>
              </button>
            </li>
          ))}
        </ol>
        </div>
      </aside>

      <form
        noValidate
        className="w-full max-w-[52rem] px-5 py-10 lg:px-16 lg:py-14"
        onSubmit={(e) => {
          e.preventDefault();
          if (calculando) return;
          if (revisao) enviar();
          else if (alterando) void revisar();
          else avancar();
        }}
      >
        {calculando && (
          <div className="escuro grid justify-items-start gap-8 p-8 sm:p-12" role="status">
            <Marca className="h-20 w-auto" entra />
            <p className="t2 max-w-[16ch]">Calculando o orçamento {ALVO[String(limpo.tipo)] ?? "do seu site"}...</p>
            <div aria-hidden="true" className="h-4 w-full max-w-[28rem] -skew-x-[14deg] bg-[#3a453e]">
              <div className="conta h-full origin-left bg-verde" />
            </div>
            <p className="text-nevoa">Somando o tipo de projeto e tudo o que você marcou.</p>
          </div>
        )}
        <div key={n} className="etapa" hidden={calculando}>
          <p className="mb-2 font-semibold text-verde-escuro">
            {revisao ? fim : `Etapa ${n + 1} de ${ETAPAS.length}`}
          </p>
          <h1 ref={titulo} tabIndex={-1} className="t2 outline-none">
            {!revisao ? etapa.titulo : estimativa ? `O orçamento ${ALVO[String(limpo.tipo)] ?? "do seu site"}` : "Confira antes de enviar"}
          </h1>
          <p className="lide mt-4 text-cinza">{!revisao ? etapa.intro : estimativa ? "Quer colocar ou tirar alguma coisa, ou trocar o formato? Altere as respostas e o valor é calculado de novo. Nada foi enviado ainda." : "Se algo mudou, volte na etapa e corrija. Nada foi enviado ainda."}</p>

          {!revisao && (
            <div className="mt-10 grid gap-8">
              {etapa.campos
                .filter((c) => visivel(c, r))
                .map((c) => (
                  <CampoForm
                    key={c.id}
                    c={c}
                    r={r}
                    fora={fora}
                    erro={erros[c.id]}
                    mudar={(v) => {
                      setR((a) => ({ ...a, [c.id]: v }));
                      if (erros[c.id]) setErros(({ [c.id]: _, ...resto }) => resto);
                    }}
                  />
                ))}
            </div>
          )}

          {revisao && (
            <>
              <div className="mt-4">{botaoAlterar}</div>
              {comValor && orcamento?.ok && (
                <div className="escuro mt-6 p-6 sm:p-8">
                  <PainelEstimativa e={estimativa} tipo={limpo.tipo} plano={limpo.plano} detalhes explicar grande titulo={limpo.plano === "entrega" || limpo.plano === "gestao" ? "Valor total" : "Duas formas de contratar"} />
                </div>
              )}
              {comValor && orcamento && !orcamento.ok && (
                <div className="mt-10 border-l-8 border-erro bg-[#fdf0ef] p-5">
                  <p>Não conseguimos calcular o orçamento agora. Tente de novo, ou envie assim mesmo: o valor vai na proposta.</p>
                  <button type="button" className="ligacao mt-2 py-2" onClick={() => void revisar()}>
                    Calcular de novo
                  </button>
                </div>
              )}
              {comValor && <h2 className="t2 mt-12">Confira as suas respostas</h2>}
              <div className="mt-8 grid gap-8">
                {resumo(limpo).map((g) => (
                  <section key={g.id} className="border-t-2 border-preto pt-5">
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="t3">{g.titulo}</h3>
                      <button type="button" className="ligacao py-2" onClick={() => irPara(ETAPAS.findIndex((e) => e.id === g.id))}>
                        Editar<span className="sr-only"> {g.titulo}</span>
                      </button>
                    </div>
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
              <label className="mt-10 flex items-start gap-3">
                <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-verde-escuro" />
                <span>
                  Li a{" "}
                  <Link to="/privacidade" target="_blank" className="ligacao">
                    política de privacidade
                  </Link>{" "}
                  e aceito que a Mídia Kest use estas respostas para preparar a proposta e falar comigo.
                </span>
              </label>
              <div className="absolute -left-[9999px]" aria-hidden="true">
                <label>
                  Não preencha
                  <input tabIndex={-1} autoComplete="off" value={apelido} onChange={(e) => setApelido(e.target.value)} />
                </label>
              </div>
            </>
          )}
        </div>

        <div aria-live="assertive">
          {aviso && (
            <div className="mt-8 border-l-8 border-erro bg-[#fdf0ef] p-5">
              <p className="font-semibold text-erro">{aviso}</p>
            </div>
          )}
        </div>

        <div className={calculando ? "hidden" : "mt-10 flex flex-wrap items-center gap-6 pl-1"}>
          <button className="btn" disabled={ocupado}>
            {revisao ? (ocupado ? "Enviando..." : "Enviar o pedido") : !alterando ? "Continuar" : comValor ? "Ver o novo valor" : "Voltar para a revisão"}
          </button>
          {revisao && botaoAlterar}
          {alterando && n + 1 < ETAPAS.length && (
            <button type="button" className="ligacao py-2" onClick={avancar}>
              Próxima etapa
            </button>
          )}
          {n > 0 && !revisao && (
            <button type="button" className="ligacao py-2" onClick={() => irPara(n - 1)}>
              Voltar
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
