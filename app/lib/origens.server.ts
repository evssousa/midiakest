// De onde vieram os pedidos e os que viraram contrato. Site que já existia antes do painel não é pedido e fica de fora. A origem é gravada no briefing (lib/origem.ts).
import { linhas } from "./db.server.ts";

export interface Origem {
  nome: string;
  anuncio: string;
  pedidos: number;
  fechados: number;
  /** Já recebido, em centavos. */
  recebido: number;
}
const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** Rede e campanha; sem elas, o site de onde a pessoa veio. */
export function nomeDaOrigem(o: Record<string, unknown>): { nome: string; anuncio: string } {
  const [rede, campanha] = [texto(o.utm_source), texto(o.utm_campaign)];
  if (texto(o.indicacao)) return { nome: "Indicação de cliente", anuncio: "" };
  if (rede || campanha) return { nome: [rede, campanha].filter(Boolean).join(", "), anuncio: texto(o.utm_content) };
  return { nome: texto(o.referencia) || "Direto ou não identificado", anuncio: "" };
}
export function agrupar(l: { origem: Record<string, unknown>; fechou: boolean; recebido: number }[]): Origem[] {
  const m = new Map<string, Origem>();
  for (const b of l) {
    const { nome, anuncio } = nomeDaOrigem(b.origem);
    const k = `${nome}\n${anuncio}`;
    const o = m.get(k) ?? { nome, anuncio, pedidos: 0, fechados: 0, recebido: 0 };
    o.pedidos++;
    o.fechados += Number(b.fechou);
    o.recebido += b.recebido;
    m.set(k, o);
  }
  return [...m.values()].sort((a, b) => b.fechados - a.fechados || b.recebido - a.recebido || b.pedidos - a.pedidos || a.nome.localeCompare(b.nome));
}
/** dias 0: desde o começo. */
export async function origens(dias: number): Promise<Origem[]> {
  const l = await linhas(
    `SELECT b.origem, EXISTS (SELECT 1 FROM contratos k WHERE k.briefing_id = b.id) AS fechou, (SELECT COALESCE(SUM(valor + multa), 0) FROM cobrancas c WHERE c.briefing_id = b.id AND c.status = 'paga') AS recebido
     FROM briefings b WHERE JSON_VALUE(COALESCE(b.origem, '{}'), '$.existente') IS NULL ${dias ? "AND b.criado_em > UTC_TIMESTAMP() - INTERVAL ? DAY" : ""}`,
    dias ? [dias] : [],
  );
  return agrupar(l.map((b) => ({ origem: b.origem ? JSON.parse(b.origem) : {}, fechou: Boolean(b.fechou), recebido: Number(b.recebido) })));
}
