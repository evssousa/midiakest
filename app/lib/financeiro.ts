// Regras de pagamento sem banco: parcelas, datas, CPF/CNPJ e o código Pix. Dinheiro em centavos, datas como AAAA-MM-DD.

// ───────────── Datas (horário de Brasília) ─────────────

const diaBrasilia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
export const hoje = (agora = new Date()) => diaBrasilia.format(agora);
export const ehData = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
export function maisDias(d: string, n: number) {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
export function proximoMes(dia = hoje()) {
  const [ano, mes] = dia.split("-").map(Number);
  return mes === 12 ? `${ano + 1}-01` : `${ano}-${String(mes + 1).padStart(2, "0")}`;
}
export const dataCurta = (d: string) => d.split("-").reverse().join("/");
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const nomeMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;

// ───────────── Parcelas e mensalidades ─────────────

/** Metade para começar, metade na aprovação do protótipo. O centavo que sobra fica na primeira. */
export const parcelas = (valor: number): [number, number] => [Math.ceil(valor / 2), Math.floor(valor / 2)];

/** Meses a cobrar: do início até o que vence nos próximos 10 dias. No máximo 60, por segurança. */
export function mesesACobrar(inicio: string, dia: number, ate: string): { mes: string; vencimento: string }[] {
  const l: { mes: string; vencimento: string }[] = [];
  let [a, m] = inicio.split("-").map(Number);
  const limite = maisDias(ate, 10);
  for (let i = 0; i < 60; i++) {
    const mes = `${a}-${String(m).padStart(2, "0")}`;
    const vencimento = `${mes}-${String(dia).padStart(2, "0")}`;
    if (vencimento > limite) break;
    l.push({ mes, vencimento });
    if (++m > 12) [a, m] = [a + 1, 1];
  }
  return l;
}

export type CobrancaStatus = "aberta" | "paga" | "cancelada";
export interface Cobranca {
  id: number;
  briefingId: number;
  protocolo: string;
  empresa: string;
  tipo: "parcela1" | "parcela2" | "mensalidade" | "avulsa";
  descricao: string;
  valor: number;
  /** Aberta: a multa de hoje. Paga: a que foi recebida. */
  multa: number;
  vencimento: string;
  status: CobrancaStatus;
  link: string;
  /** O cliente disse que pagou; falta a agência conferir. */
  informadoEm: string | null;
  pagoEm: string | null;
  forma: string;
}
export const FORMAS = ["Pix", "Cartão", "Boleto", "Transferência", "Dinheiro"];

export function situacaoCobranca(c: Pick<Cobranca, "status" | "vencimento" | "informadoEm">, dia = hoje()) {
  if (c.status === "paga") return { l: "Paga", alerta: false };
  if (c.status === "cancelada") return { l: "Cancelada", alerta: false };
  if (c.informadoEm) return { l: "Em conferência", alerta: false };
  if (c.vencimento < dia) return { l: "Atrasada", alerta: true };
  return { l: c.vencimento === dia ? "Vence hoje" : "A vencer", alerta: false };
}

/** Dias corridos, depois do vencimento, para pagar a mensalidade antes de o site sair do ar. A agência tira o site do ar: nada é automático. */
export const DIAS_TOLERANCIA = 5;
/** Multa única da mensalidade atrasada, em %. O Código de Defesa do Consumidor (art. 52, § 1º) não deixa passar de 2%. */
export const MULTA = 2;
/** Horas para o site voltar ao ar depois do pagamento. */
export const HORAS_VOLTA = 24;

/** A multa vale a partir do dia seguinte ao vencimento. Quem já avisou que pagou fica com o valor do dia do aviso. */
export function multaDe(c: Pick<Cobranca, "tipo" | "valor" | "vencimento" | "informadoEm">, dia = hoje()): number {
  const quando = c.informadoEm ? hoje(new Date(c.informadoEm)) : dia;
  return c.tipo === "mensalidade" && quando > c.vencimento ? Math.round((c.valor * MULTA) / 100) : 0;
}

/** Só para mensalidade atrasada: o último dia para pagar e se ele já passou. */
export function limiteMensalidade(c: Pick<Cobranca, "tipo" | "status" | "vencimento" | "informadoEm">, dia = hoje()): { limite: string; passou: boolean } | null {
  if (c.tipo !== "mensalidade" || !situacaoCobranca(c, dia).alerta) return null;
  const limite = maisDias(c.vencimento, DIAS_TOLERANCIA);
  return { limite, passou: dia > limite };
}

/** O que muda quando a cobrança atrasa, em uma frase que serve para o cliente e para a agência. */
export function avisoAtraso(c: Pick<Cobranca, "tipo" | "status" | "vencimento" | "informadoEm">, dia = hoje()): string {
  const l = limiteMensalidade(c, dia);
  if (l) return l.passou ? `O prazo para pagar terminou em ${dataCurta(l.limite)}.` : `Pagamento até ${dataCurta(l.limite)} evita que o site saia do ar.`;
  if (!situacaoCobranca(c, dia).alerta) return "";
  return c.tipo === "parcela1" ? "O projeto começa depois deste pagamento." : c.tipo === "parcela2" ? "O prazo do projeto está pausado até o pagamento." : "";
}

// ───────────── CPF e CNPJ ─────────────

const digito = (s: string, pesos: number[]) => {
  const r = [...s].reduce((t, ch, i) => t + (ch.charCodeAt(0) - 48) * pesos[i], 0) % 11;
  return String(r < 2 ? 0 : 11 - r);
};
const P1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Só letras e números, conferidos pelos dígitos. Aceita o CNPJ com letras. null: inválido. */
export function lerDocumento(s: string): string | null {
  const d = s.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (/^(.)\1+$/.test(d)) return null;
  if (/^\d{11}$/.test(d)) {
    const a = digito(d.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
    const b = digito(d.slice(0, 9) + a, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
    return d.endsWith(a + b) ? d : null;
  }
  if (/^[0-9A-Z]{12}\d{2}$/.test(d)) {
    const a = digito(d.slice(0, 12), P1);
    const b = digito(d.slice(0, 12) + a, [6, ...P1]);
    return d.endsWith(a + b) ? d : null;
  }
  return null;
}
export const documentoLegivel = (d: string) =>
  d.length === 11 ? `CPF ${d.replace(/(.{3})(.{3})(.{3})(.{2})/, "$1.$2.$3-$4")}` : `CNPJ ${d.replace(/(.{2})(.{3})(.{3})(.{4})(.{2})/, "$1.$2.$3/$4-$5")}`;

// ───────────── Pix ─────────────

export const TIPOS_PIX = { documento: "CPF ou CNPJ", celular: "Celular", email: "E-mail", aleatoria: "Chave aleatória" } as const;
export type TipoPix = keyof typeof TIPOS_PIX;

/** A chave no formato que o banco espera. null: não confere com o tipo. */
export function lerChavePix(tipo: string, s: string): string | null {
  const t = s.trim();
  if (tipo === "documento") return lerDocumento(t);
  if (tipo === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t) && t.length <= 77 ? t.toLowerCase() : null;
  if (tipo === "aleatoria") return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(t) ? t.toLowerCase() : null;
  if (tipo === "celular") {
    const n = t.replace(/\D/g, "").replace(/^55(?=\d{11}$)/, "");
    return /^\d{2}9\d{8}$/.test(n) ? `+55${n}` : null;
  }
  return null;
}

const campo = (id: string, v: string) => id + String(v.length).padStart(2, "0") + v;
const simples = (s: string, max: number) => s.normalize("NFD").replace(/[^\x20-\x7e]/g, "").trim().slice(0, max).trim();

function crc16(s: string) {
  let c = 0xffff;
  for (const ch of s) {
    c ^= ch.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, "0");
}

/** "Pix copia e cola" (BR Code do Banco Central) com valor e identificação. O dinheiro cai direto na conta da chave. */
export function codigoPix(p: { chave: string; nome: string; cidade: string; valor?: number; id?: string }) {
  const corpo =
    campo("00", "01") +
    campo("26", campo("00", "br.gov.bcb.pix") + campo("01", p.chave)) +
    campo("52", "0000") +
    campo("53", "986") +
    (p.valor ? campo("54", (p.valor / 100).toFixed(2)) : "") +
    campo("58", "BR") +
    campo("59", simples(p.nome, 25)) +
    campo("60", simples(p.cidade, 15)) +
    campo("62", campo("05", p.id?.replace(/[^0-9A-Za-z]/g, "").slice(0, 25) || "***")) +
    "6304";
  return corpo + crc16(corpo);
}
