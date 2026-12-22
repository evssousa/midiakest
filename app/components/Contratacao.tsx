// Peças da contratação usadas nos dois painéis: texto do contrato, prova da assinatura, valores e cobranças.
import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import type { Proposta } from "~/lib/contrato";
import { dataHora } from "~/lib/datas";
import { avisoAtraso, dataCurta, documentoLegivel, parcelas, situacaoCobranca, type Cobranca } from "~/lib/financeiro";
import { reais } from "~/lib/precos";

export function TextoContrato({ texto }: { texto: string }) {
  return (
    <div className="max-w-[46rem]">
      {texto.split(/\n(?=## )/).map((parte, i) => {
        const [primeira, ...resto] = parte.split("\n");
        const titulo = primeira.startsWith("## ") ? primeira.slice(3) : "";
        return (
          <section key={i} className="mb-7">
            {titulo && <h3 className="mb-2 text-xl tracking-[-0.02em]">{titulo}</h3>}
            <p className="break-words whitespace-pre-line">{(titulo ? resto : [primeira, ...resto]).join("\n").trim()}</p>
          </section>
        );
      })}
    </div>
  );
}

export interface Prova {
  nome: string;
  documento: string;
  email: string;
  assinadoEm: string;
  ip: string;
  navegador: string;
  hash: string;
}
export function ProvaAssinatura({ c }: { c: Prova }) {
  const itens = [
    ["Assinado por", `${c.nome}, ${documentoLegivel(c.documento)}`],
    ["Conta", c.email],
    ["Data e hora", `${dataHora(c.assinadoEm)} (horário de Brasília)`],
    ["Endereço IP", c.ip],
    ["Navegador", c.navegador],
    ["Código do texto (SHA-256)", c.hash],
  ];
  return (
    <section className="max-w-[46rem] border-t-2 border-preto pt-5">
      <h2 className="t3">Registro da assinatura</h2>
      <dl className="mt-4 grid gap-2">
        {itens.map(([t, v]) => (
          <div key={t}>
            <dt className="inline font-semibold">{t}: </dt>
            <dd className="inline [overflow-wrap:anywhere]">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export const Valor = ({ t, v, alerta }: { t: string; v: string; alerta?: boolean }) => (
  <div className="flex flex-col-reverse justify-end">
    <dt>{t}</dt>
    <dd className={`text-[1.75rem] leading-tight font-semibold tracking-[-0.035em] ${alerta ? "text-erro" : ""}`}>{v}</dd>
  </div>
);

/** O que está sendo contratado e quando cada valor é pago. */
export function ResumoProposta({ p }: { p: Pick<Proposta, "plano" | "escopo" | "prazo" | "valor" | "desconto" | "mensal" | "entregue"> }) {
  const [p1, p2] = parcelas(p.valor);
  return (
    <div className="grid gap-7">
      <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
        <Valor t={`${p.plano === "gestao" ? "Site cuidado" : "Site entregue"}, desenvolvimento`} v={reais(p.valor)} />
        <Valor t="Para começar" v={reais(p1)} />
        <Valor t="Na aprovação do protótipo" v={reais(p2)} />
        {p.mensal > 0 && <Valor t="Depois de publicado" v={`${reais(p.mensal)} por mês`} />}
      </dl>
      {p.desconto > 0 && <p className="border-l-4 border-verde pl-4">Já com {reais(p.desconto)} de desconto por indicação. Sem ele, o desenvolvimento seria {reais(p.valor + p.desconto)}.</p>}
      <p className="max-w-[46rem]">Você pode desistir em até 7 dias da assinatura e recebe tudo de volta. Depois da entrega, há 90 dias de garantia para corrigir falhas. As regras completas estão no termo de trabalho.</p>
      {p.entregue > 0 && <p className="max-w-[46rem]">Se um dia quiser levar o site para outra hospedagem, você paga só o que faltar para {reais(p.entregue)}, o valor dele como site entregue. A entrada e as mensalidades já pagas contam.</p>}
      <div>
        <h3 className="font-semibold tracking-normal">O que será feito</h3>
        <p className="mt-2 max-w-[46rem] break-words whitespace-pre-line">{p.escopo}</p>
      </div>
      <div>
        <h3 className="font-semibold tracking-normal">Prazo</h3>
        <p className="mt-2 max-w-[46rem] break-words">{p.prazo}</p>
      </div>
    </div>
  );
}

/** Uma cobrança em linha. Os botões de cada painel entram como `children`. */
/** `recibo`: onde fica o recibo das pagas ("/cliente" ou "/admin"). */
export function LinhaCobranca({ c, empresa, recibo, children }: { c: Cobranca; empresa?: boolean; recibo?: "/cliente" | "/admin"; children?: ReactNode }) {
  const s = situacaoCobranca(c);
  const aviso = avisoAtraso(c);
  const cor = s.alerta ? "bg-erro text-white" : c.status === "paga" ? "bg-menta" : c.informadoEm ? "bg-verde" : "border border-preto";
  return (
    <li className="grid gap-x-8 gap-y-3 border-b border-linha py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="min-w-0">
        {empresa && <p className="break-words text-cinza">{c.empresa}</p>}
        <p className="text-lg font-semibold break-words">{c.descricao}</p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-semibold">{reais(c.valor + c.multa)}</span>
          {c.multa > 0 && <span className="text-cinza">com multa de {reais(c.multa)}</span>}
          <span className="text-cinza">{c.status === "paga" && c.pagoEm ? `paga em ${dataHora(c.pagoEm)}${c.forma ? `, ${c.forma}` : ""}` : `vence em ${dataCurta(c.vencimento)}`}</span>
          <span className={`px-2.5 text-[0.95rem] font-semibold ${cor}`}>{s.l}</span>
        </p>
        {aviso && <p className="mt-1 font-semibold text-erro">{aviso}</p>}
        {recibo && c.status === "paga" && (
          <Link to={`${recibo}/financeiro/${c.id}/recibo`} className="mt-1 inline-block py-1 underline underline-offset-4">
            Ver o recibo
          </Link>
        )}
      </div>
      {children}
    </li>
  );
}

/** Campo só de leitura com botão de copiar. */
export function Copiar({ rotulo, texto, botao }: { rotulo: string; texto: string; botao: string }) {
  const campo = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState("");
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso("Copiado");
    } catch {
      campo.current?.select();
      setAviso("O navegador não deixou copiar. O texto está selecionado: copie por ele.");
    }
  };
  return (
    <div className="grid gap-4">
      <label>
        <span className="mb-2 block font-semibold">{rotulo}</span>
        <input ref={campo} readOnly value={texto} className="entrada" onFocus={(e) => e.target.select()} />
      </label>
      <div className="flex flex-wrap items-center gap-5 pl-1">
        <button type="button" className="btn btn-preto" onClick={copiar}>
          {botao}
        </button>
        <p role="status" className="font-semibold text-verde-escuro">
          {aviso}
        </p>
      </div>
    </div>
  );
}
