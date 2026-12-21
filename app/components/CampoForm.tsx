// Um campo do briefing. Usado no briefing e na prévia do orçamento.
import { opcoesDe, type Campo, type Fora, type Respostas } from "~/lib/briefing";

interface Props {
  c: Campo;
  r: Respostas;
  /** O que está desativado em Preços. */
  fora?: Fora;
  erro?: string;
  mudar: (v: string | string[]) => void;
  /** Texto ao lado de cada opção (ex.: quanto ela soma no valor). */
  extra?: (v: string) => string;
}

export function CampoForm({ c, r, fora, erro, mudar, extra }: Props) {
  const valor = r[c.id];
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
    const opcoes = opcoesDe(c, r, fora);
    const comTexto = opcoes.some((o) => o.d);
    const grupos = [...new Set(opcoes.map((o) => o.g))];
    return (
      <fieldset aria-describedby={ids} id={`campo-${c.id}`}>
        <legend className="mb-3 font-semibold">{rotulo}</legend>
        {grupos.map((g) => (
          <div key={g ?? ""} role={g ? "group" : undefined} aria-label={g} className={g ? "mt-6 first-of-type:mt-0" : undefined}>
            {g && <p className="mb-2 text-[0.975rem] text-cinza">{g}</p>}
            <div className={comTexto ? "grid gap-2 sm:grid-cols-2" : "flex flex-wrap gap-2"}>
              {opcoes
                .filter((o) => o.g === g)
                .map((o) => {
                  const soma = extra?.(o.v);
                  return (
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
                      {soma && <span className="mt-1.5 block text-[0.95rem] font-semibold">{soma}</span>}
                    </label>
                  );
                })}
            </div>
          </div>
        ))}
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
