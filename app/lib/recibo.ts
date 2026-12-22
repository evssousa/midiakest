// O recibo de cada pagamento. A agência trabalha com CPF e não emite nota fiscal: o recibo é o comprovante do cliente.
import { documentoLegivel } from "./financeiro.ts";
import { reais } from "./precos.ts";

const UNI = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZ = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CEM = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

/** De 1 a 999. */
function ate999(n: number): string {
  if (n === 100) return "cem";
  const partes = [CEM[Math.floor(n / 100)]];
  const r = n % 100;
  partes.push(r < 20 ? UNI[r] : [DEZ[Math.floor(r / 10)], UNI[r % 10]].filter(Boolean).join(" e "));
  return partes.filter(Boolean).join(" e ");
}

/** Número inteiro por extenso, até 999.999.999. */
function inteiro(n: number): string {
  if (n === 0) return "zero";
  const grupos: [number, string, string][] = [
    [Math.floor(n / 1_000_000), "milhão", "milhões"],
    [Math.floor(n / 1000) % 1000, "mil", "mil"],
    [n % 1000, "", ""],
  ];
  const ditos = grupos.filter(([g]) => g > 0).map(([g, um, varios]) => (um === "mil" && g === 1 ? "mil" : [ate999(g), g === 1 ? um : varios].filter(Boolean).join(" ")));
  // "mil e quinhentos" e "mil e vinte", mas "mil duzentos e trinta".
  const ultimo = n % 1000;
  const e = ditos.length > 1 && ultimo > 0 && (ultimo < 100 || ultimo % 100 === 0);
  return e ? `${ditos.slice(0, -1).join(" ")} e ${ditos.at(-1)}` : ditos.join(" ");
}

/** Centavos por extenso: 150000 → "mil e quinhentos reais". */
export function porExtenso(c: number): string {
  const r = Math.floor(c / 100);
  const cent = c % 100;
  const de = r >= 1_000_000 && r % 1_000_000 === 0 ? " de" : "";
  const parteReais = r ? `${inteiro(r)}${de} ${r === 1 ? "real" : "reais"}` : "";
  const parteCent = cent ? `${inteiro(cent)} ${cent === 1 ? "centavo" : "centavos"}` : "";
  return [parteReais, parteCent].filter(Boolean).join(" e ") || "zero reais";
}

export interface DadosRecibo {
  numero: string;
  valor: number;
  descricao: string;
  protocolo: string;
  pagoEm: string;
  forma: string;
  cliente: { nome: string; documento: string };
  agencia: { nome: string; documento: string; endereco: string };
}

/** O texto principal. Sem o documento do cliente, sai só o nome. */
export function textoRecibo(d: DadosRecibo, dia: string) {
  const doc = d.cliente.documento ? `, ${documentoLegivel(d.cliente.documento)}` : "";
  const forma = d.forma ? `, por ${d.forma === "Pix" ? "Pix" : d.forma.toLowerCase()}` : "";
  return `Recebi de ${d.cliente.nome}${doc}, a quantia de ${reais(d.valor)} (${porExtenso(d.valor)}), referente a “${d.descricao}”, do pedido ${d.protocolo}, paga em ${dia}${forma}.`;
}
