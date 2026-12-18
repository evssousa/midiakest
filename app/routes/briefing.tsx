import { useEffect, useRef, useState } from "react";
import { data, Link, useFetcher, useSearchParams } from "react-router";
import type { Route } from "./+types/briefing";
import { BotaoWhats, Marca } from "~/components/ui";
import { clientIp, sameOrigin } from "~/lib/auth.server";
import { CAMPOS, errosDe, ETAPAS, limpar, mensagemWhatsapp, resumo, visivel, type Campo, type Respostas } from "~/lib/briefing";
import { avisarBriefing } from "~/lib/email.server";
import { CAMPOS_ORIGEM, lerOrigem } from "~/lib/origem";
import { seo } from "~/lib/seo";
import { criarBriefing } from "~/lib/store.server";

export const meta = () => seo({ title: "Briefing", path: "/briefing", description: "Conte o que você precisa em cinco etapas e receba uma proposta da Mídia Kest com valor e prazo. Não custa nada e não obriga a contratar." });

// ───────────── Envio ─────────────

type Resultado = { ok: true; protocolo: string } | { ok: false; erro: string; erros?: Record<string, string> };

const envios = new Map<string, number[]>();
/** No máximo 6 briefings por hora do mesmo IP. */
function passouDoLimite(ip: string) {
  const agora = Date.now();
  for (const [k, l] of envios) if (l.every((t) => agora - t > 3600_000)) envios.delete(k);
  const l = (envios.get(ip) ?? []).filter((t) => agora - t < 3600_000);
  if (l.length >= 6) return true;
  envios.set(ip, [...l, agora]);
  return false;
}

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

  const r = limpar(corpo.respostas);
  const erros = errosDe(CAMPOS, r);
  if (Object.keys(erros).length) return falha(400, "Faltou preencher alguma resposta.", erros);
  if (corpo.aceite !== true) return falha(400, "Marque que leu a política de privacidade para enviar.");
  if (passouDoLimite(clientIp(request))) return falha(429, "Recebemos muitos envios seguidos. Espere uma hora ou mande pelo WhatsApp.");

  const o = (corpo.origem && typeof corpo.origem === "object" ? corpo.origem : {}) as Record<string, unknown>;
  const origem: Record<string, string> = {};
  for (const k of CAMPOS_ORIGEM) if (typeof o[k] === "string") origem[k] = o[k].slice(0, 200);

  try {
    const protocolo = await criarBriefing(r, origem);
    void avisarBriefing(r, protocolo);
    return data<Resultado>({ ok: true, protocolo });
  } catch (err) {
    console.error("[briefing] não gravou:", (err as Error).message);
    return falha(500, "O briefing não foi gravado. Suas respostas continuam aqui: tente de novo ou mande pelo WhatsApp.");
  }
}

// ───────────── Campos ─────────────

function CampoForm({ c, valor, erro, mudar }: { c: Campo; valor: string | string[] | undefined; erro?: string; mudar: (v: string | string[]) => void }) {
  const ids = [c.ajuda && `${c.id}-ajuda`, erro && `${c.id}-erro`].filter(Boolean).join(" ") || undefined;
  const rotulo = (
    <>
      {c.label}
      {!c.obrigatorio && <span className="font-normal text-cinza"> (opcional)</span>}
    </>
  );
  const extras = (
    <>
      {c.ajuda && (
        <p id={`${c.id}-ajuda`} className="mt-2 text-[0.95rem] text-cinza">
          {c.ajuda}
        </p>
      )}
      {erro && (
        <p id={`${c.id}-erro`} className="mt-2 font-semibold text-erro">
          {erro}
        </p>
      )}
    </>
  );

  if (c.tipo === "escolha" || c.tipo === "multi") {
    const multi = c.tipo === "multi";
    const marcados = Array.isArray(valor) ? valor : [];
    const comTexto = c.opcoes.some((o) => o.d);
    return (
      <fieldset aria-describedby={ids} id={`campo-${c.id}`}>
        <legend className="mb-3 font-semibold">{rotulo}</legend>
        <div className={comTexto ? "grid gap-2 sm:grid-cols-2" : "flex flex-wrap gap-2"}>
          {c.opcoes.map((o) => (
            <label key={o.v} className="escolha">
              <input
                type={multi ? "checkbox" : "radio"}
                name={c.id}
                value={o.v}
                checked={multi ? marcados.includes(o.v) : valor === o.v}
                onChange={(e) => mudar(multi ? (e.target.checked ? [...marcados, o.v] : marcados.filter((x) => x !== o.v)) : o.v)}
              />
              <span className="font-semibold">{o.l}</span>
              {o.d && <span className="mt-0.5 block text-[0.95rem]">{o.d}</span>}
            </label>
          ))}
        </div>
        {extras}
      </fieldset>
    );
  }

  const comum = {
    id: `campo-${c.id}`,
    name: c.id,
    className: "entrada",
    maxLength: c.max,
    placeholder: c.placeholder,
    value: typeof valor === "string" ? valor : "",
    required: c.obrigatorio,
    "aria-invalid": erro ? true : undefined,
    "aria-describedby": ids,
    onChange: (e: { target: { value: string } }) => mudar(e.target.value),
  };
  return (
    <div>
      <label htmlFor={comum.id} className="mb-2 block font-semibold">
        {rotulo}
      </label>
      {c.tipo === "area" ? <textarea {...comum} rows={3} /> : <input {...comum} type={c.tipo === "texto" ? "text" : c.tipo} autoComplete={c.auto ?? "off"} />}
      {extras}
    </div>
  );
}

// ───────────── Página ─────────────

const RASCUNHO = "mk_briefing";

export default function BriefingPagina() {
  const [params] = useSearchParams();
  const [r, setR] = useState<Respostas>(() => limpar({ tipo: params.get("tipo"), plano: params.get("plano"), empresa: params.get("empresa") }));
  const [n, setN] = useState(0);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aceite, setAceite] = useState(false);
  const [apelido, setApelido] = useState("");
  const [pronto, setPronto] = useState(false);
  const [enviado, setEnviado] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const fetcher = useFetcher<Resultado>();
  const titulo = useRef<HTMLHeadingElement>(null);
  const ocupado = fetcher.state !== "idle";
  const revisao = n === ETAPAS.length;
  const etapa = ETAPAS[n];

  // Recupera o rascunho; o que veio no endereço (tipo, plano, empresa) tem preferência.
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(RASCUNHO) ?? "null");
      if (s) setR((atual) => limpar({ ...s, ...Object.fromEntries(Object.entries(atual).filter(([, v]) => v.length)) }));
    } catch {
      // rascunho ilegível: começa do zero
    }
    setPronto(true);
  }, []);
  useEffect(() => {
    if (!pronto || enviado) return;
    try {
      localStorage.setItem(RASCUNHO, JSON.stringify(r));
    } catch {
      // sem armazenamento: segue sem rascunho
    }
  }, [r, pronto, enviado]);

  const irPara = (i: number) => {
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

  useEffect(() => {
    const d = fetcher.data;
    if (!d || fetcher.state !== "idle") return;
    if (d.ok) {
      setEnviado(d.protocolo);
      try {
        localStorage.removeItem(RASCUNHO);
      } catch {}
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "instant" });
        titulo.current?.focus({ preventScroll: true });
      });
      return;
    }
    if (d.erros && Object.keys(d.erros).length) {
      const i = ETAPAS.findIndex((e) => e.campos.some((c) => d.erros![c.id]));
      setErros(d.erros);
      irPara(Math.max(0, i));
      focarErro(d.erros);
    }
    setAviso(d.erro);
  }, [fetcher.data, fetcher.state]);

  const avancar = () => {
    const e = errosDe(etapa.campos, r);
    setErros(e);
    if (Object.keys(e).length) return focarErro(e);
    irPara(n + 1);
  };
  const enviar = () => {
    if (ocupado) return;
    if (!aceite) return setAviso("Marque que leu a política de privacidade para enviar.");
    setAviso("");
    void fetcher.submit(JSON.stringify({ respostas: r, origem: lerOrigem(), aceite, apelido }), { method: "post", encType: "application/json" });
  };

  if (enviado)
    return (
      <section className="escuro">
        <div className="caixa faixa grid justify-items-start gap-7">
          <Marca className="h-24 w-auto" entra />
          <h1 ref={titulo} tabIndex={-1} className="t1 max-w-[16ch] outline-none">
            Briefing recebido
          </h1>
          <p className="lide text-nevoa">
            O seu protocolo é <strong className="text-verde">{enviado}</strong>. A gente vai ler as respostas e falar com você pelo WhatsApp ou pelo e-mail que informou.
          </p>
          <p className="lide text-nevoa">Quer adiantar a conversa? Mande uma mensagem com o protocolo.</p>
          <div className="flex flex-wrap gap-5 pl-1">
            <BotaoWhats className="btn" texto={mensagemWhatsapp(r, enviado)}>
              Continuar no WhatsApp
            </BotaoWhats>
            <Link to="/portfolio" className="btn btn-linha">
              Ver o portfólio
            </Link>
          </div>
        </div>
      </section>
    );

  const passos = [...ETAPAS.map((e) => e.curto), "Revisão"];
  return (
    <div className="grid lg:grid-cols-[22rem_1fr]">
      <aside className="escuro px-5 py-6 lg:px-10 lg:py-14">
        <div className="lg:sticky lg:top-32">
        <p className="text-xl font-semibold max-lg:sr-only">Briefing</p>
        <p className="mt-3 text-nevoa max-lg:hidden">As respostas ficam salvas neste navegador até você enviar.</p>
        <ol className="flex gap-1.5 lg:mt-8 lg:grid lg:gap-1" aria-label="Etapas">
          {passos.map((p, i) => (
            <li key={p} className="max-lg:flex-1">
              <button
                type="button"
                disabled={i >= n}
                aria-current={i === n ? "step" : undefined}
                aria-label={`Etapa ${i + 1}: ${p}`}
                onClick={() => irPara(i)}
                className="group flex w-full items-center gap-4 py-2 text-left font-semibold text-nevoa disabled:cursor-default aria-[current]:text-white max-lg:justify-center"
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
          if (revisao) enviar();
          else avancar();
        }}
      >
        <div key={n} className="etapa">
          <p className="mb-2 font-semibold text-verde-escuro">
            {revisao ? "Revisão" : `Etapa ${n + 1} de ${ETAPAS.length}`}
          </p>
          <h1 ref={titulo} tabIndex={-1} className="t2 outline-none">
            {revisao ? "Confira antes de enviar" : etapa.titulo}
          </h1>
          <p className="lide mt-4 text-cinza">{revisao ? "Se algo mudou, volte na etapa e corrija." : etapa.intro}</p>

          {!revisao && (
            <div className="mt-10 grid gap-8">
              {etapa.campos
                .filter((c) => visivel(c, r))
                .map((c) => (
                  <CampoForm
                    key={c.id}
                    c={c}
                    valor={r[c.id]}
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
              <div className="mt-10 grid gap-8">
                {resumo(r).map((g) => (
                  <section key={g.id} className="border-t-2 border-preto pt-5">
                    <div className="flex items-center justify-between gap-4">
                      <h2 className="t3">{g.titulo}</h2>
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
              {fetcher.data && !fetcher.data.ok && !fetcher.data.erros && (
                <p className="mt-3">
                  <BotaoWhats className="ligacao inline-flex items-center gap-2" texto={mensagemWhatsapp(r)}>
                    Mandar o resumo pelo WhatsApp
                  </BotaoWhats>
                </p>
              )}
            </div>
          )}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-6 pl-1">
          <button className="btn" disabled={ocupado}>
            {revisao ? (ocupado ? "Enviando..." : "Enviar briefing") : "Continuar"}
          </button>
          {n > 0 && (
            <button type="button" className="ligacao py-2" onClick={() => irPara(n - 1)}>
              Voltar
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
