// A conta do orçamento. Regra fixa: as mesmas escolhas dão sempre o mesmo valor. Tudo em centavos.
// Os valores vêm da tela /admin/precos; aqui não existe preço escrito.
import type { Fora, Respostas } from "./briefing.ts";
import { FAIXAS_PRODUTOS, RECURSOS } from "./recursos.ts";
import { TIPO_LABEL, type TipoId } from "./site.ts";

/** null: sem preço definido. 0: incluído. */
export interface Preco {
  valor: number | null;
  mensal: number | null;
  /** Não entra na conta: vai para análise na proposta. */
  analise: boolean;
  /** Fora do site por enquanto. O preço continua guardado. */
  desativado: boolean;
}
export interface Precos {
  ativo: boolean;
  /** Entrada do site cuidado, em % do valor do projeto. */
  entradaPct: number;
  /** Quanto o visual exclusivo soma, em % do valor do tipo de projeto. null: o valor vai na proposta. */
  exclusivoPct: number | null;
  paginasInclusas: number | null;
  paginaExtra: number | null;
  tipos: Record<string, Preco>;
  recursos: Record<string, Preco>;
  produtos: Record<string, number | null>;
}

export const TIPOS = Object.keys(TIPO_LABEL) as TipoId[];
const MAX = 100_000_000;
const EXCLUSIVO = "Visual exclusivo, criado do zero";

const inteiro = (v: unknown, max = MAX) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null);
function preco(v: unknown, analise = false): Preco {
  const p = (v && typeof v === "object" ? v : {}) as Partial<Preco>;
  return { valor: inteiro(p.valor), mensal: inteiro(p.mensal), analise: typeof p.analise === "boolean" ? p.analise : analise, desativado: p.desativado === true };
}

/** Completa e confere o que veio do banco: um recurso novo no código entra sem preço, nunca quebra a conta. */
export function normalizar(bruto: unknown): Precos {
  const b = (bruto && typeof bruto === "object" ? bruto : {}) as Partial<Precos>;
  return {
    ativo: b.ativo === true,
    entradaPct: inteiro(b.entradaPct, 100) ?? 100,
    // Tabela gravada antes de 23/12/2026 não tem o campo: vale o que o dono decidiu.
    exclusivoPct: b.exclusivoPct === undefined ? 50 : inteiro(b.exclusivoPct, 300),
    paginasInclusas: inteiro(b.paginasInclusas, 50),
    paginaExtra: inteiro(b.paginaExtra),
    tipos: Object.fromEntries(TIPOS.map((t) => [t, preco(b.tipos?.[t], t === "sistema")])),
    recursos: Object.fromEntries(RECURSOS.map((r) => [r.v, preco(b.recursos?.[r.v], r.analise)])),
    produtos: Object.fromEntries(FAIXAS_PRODUTOS.map((f) => [f, inteiro(b.produtos?.[f])])),
  };
}

export const temPreco = (p: Precos) => TIPOS.some((t) => p.tipos[t].valor !== null && !p.tipos[t].desativado);

/** O que está desativado. Com todos os tipos desativados o site ficaria sem serviço nenhum: aí nenhum sai. */
export function desativados(p: Precos): Fora {
  const de = (x: Record<string, Preco>) => Object.keys(x).filter((k) => x[k].desativado);
  const tipos = de(p.tipos);
  return { tipos: tipos.length < TIPOS.length ? tipos : [], recursos: de(p.recursos) };
}

export interface Estimativa {
  tipo: string;
  itens: { l: string; valor: number; mensal: number }[];
  /** O que ficou fora da conta e depende de conversa. */
  analise: string[];
  /** true: só dá para dizer "a partir de". */
  aberta: boolean;
  /** O valor é um só: `de` e `ate` iguais. Pedidos de antes de 21/12/2026 guardam uma faixa. */
  entrega: { de: number; ate: number };
  gestao: { de: number; ate: number; mensal: number | null };
}

/** null quando o tipo ainda não foi escolhido ou não tem preço. Espera respostas já passadas por `limpar`. */
export function calcular(r: Respostas, p: Precos): Estimativa | null {
  const tipo = String(r.tipo ?? "");
  const base = Object.hasOwn(p.tipos, tipo) ? p.tipos[tipo] : null;
  if (!base || base.valor === null) return null;

  const itens = [{ l: TIPO_LABEL[tipo as TipoId], valor: base.valor, mensal: base.mensal ?? 0 }];
  const analise: string[] = [];

  if (r.visual === "exclusivo") {
    if (p.exclusivoPct === null) analise.push(EXCLUSIVO);
    else itens.push({ l: EXCLUSIVO, valor: Math.round((base.valor * p.exclusivoPct) / 10_000) * 100, mensal: 0 });
  }
  const paginas = Array.isArray(r.paginas) ? r.paginas.length : 0;
  if (p.paginasInclusas !== null && p.paginaExtra !== null && paginas > p.paginasInclusas) {
    const n = paginas - p.paginasInclusas;
    itens.push({ l: n === 1 ? "1 página a mais" : `${n} páginas a mais`, valor: n * p.paginaExtra, mensal: 0 });
  }
  if (typeof r.produtos === "string" && Object.hasOwn(p.produtos, r.produtos)) {
    const valor = p.produtos[r.produtos];
    const l = `Loja com ${r.produtos.toLowerCase()} produtos`;
    if (valor === null) analise.push(l);
    else itens.push({ l, valor, mensal: 0 });
  }
  for (const rec of RECURSOS) {
    if (!Array.isArray(r.recursos) || !r.recursos.includes(rec.v)) continue;
    const x = p.recursos[rec.v];
    if (x.analise || x.valor === null) analise.push(rec.l);
    else itens.push({ l: rec.l, valor: x.valor, mensal: x.mensal ?? 0 });
  }

  const total = itens.reduce((s, i) => s + i.valor, 0);
  const entrada = Math.round((total * p.entradaPct) / 10_000) * 100;
  return {
    tipo,
    itens,
    analise,
    aberta: base.analise || analise.length > 0,
    entrega: { de: total, ate: total },
    gestao: { de: entrada, ate: entrada, mensal: base.mensal === null ? null : itens.reduce((s, i) => s + i.mensal, 0) },
  };
}

// ───────────── Texto ─────────────

export const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });

export function faixa(v: { de: number; ate: number }, aberta: boolean) {
  if (aberta) return `A partir de ${reais(v.de)}`;
  return v.ate > v.de ? `De ${reais(v.de)} a ${reais(v.ate)}` : reais(v.de);
}
export const mensalidade = (m: number | null) => (m === null ? "Mensalidade definida na proposta" : m === 0 ? "Sem mensalidade" : `${reais(m)} por mês`);

/** Uma linha, no formato que a pessoa escolheu. */
export function estimativaCurta(e: Estimativa, plano: unknown) {
  const entrega = faixa(e.entrega, e.aberta);
  const gestao = `${faixa(e.gestao, e.aberta)} de entrada, ${mensalidade(e.gestao.mensal).toLowerCase().replace("r$", "R$")}`;
  if (plano === "entrega") return entrega;
  if (plano === "gestao") return gestao;
  return `${entrega} (entregue) ou ${gestao} (cuidado)`;
}

/** O que cada recurso soma, para mostrar ao lado dele. */
export function acrescimo(p: Precos, v: string) {
  const x = p.recursos[v];
  if (!x) return "";
  if (x.analise || x.valor === null) return "Valor na proposta";
  const partes = [x.valor ? `+ ${reais(x.valor)}` : "", x.mensal ? `+ ${reais(x.mensal)}/mês no site cuidado` : ""].filter(Boolean);
  return partes.join(" e ") || "Incluído";
}

/** "1.500", "1500,50", "R$ 1.500,00" → centavos. Vazio → null. Texto que não é valor → undefined. */
export function lerReais(s: string): number | null | undefined {
  let t = s.replace(/R\$|\s/g, "");
  if (!t) return null;
  if (t.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return undefined;
  const c = Math.round(Number(t) * 100);
  return c <= MAX ? c : undefined;
}
