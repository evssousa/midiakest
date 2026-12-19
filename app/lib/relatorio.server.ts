// Relatório do mês do site cuidado: visitas, tempo no ar e o que foi feito. Só números medidos, nada estimado.
import { linhas, muda } from "./db.server.ts";
import { avisarCliente } from "./email.server.ts";
import { hoje, nomeMes } from "./financeiro.ts";

export interface Relatorio {
  site: string;
  mes: string;
  /** null: o site ainda não conta visitas. */
  visitas: number | null;
  /** Em %. null: nenhuma verificação no mês. */
  noAr: number | null;
  trabalhos: { id: number; dia: string; texto: string }[];
  chamados: number;
}
const antes = (mes: string) => {
  const [a, m] = mes.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
};
export const mesAnterior = () => antes(hoje().slice(0, 7));
/** Do mês atual até o mês em que o site entrou no painel, no máximo 12. */
export function mesesDesde(criadoEm: string): string[] {
  const l = [hoje().slice(0, 7)];
  while (l.length < 12 && l.at(-1)! > criadoEm.slice(0, 7)) l.push(antes(l.at(-1)!));
  return l;
}

export async function relatorioDe(site: { id: number; nome: string; briefingId: number | null }, mes: string): Promise<Relatorio> {
  const faixa = [`${mes}-01`, `${mes}-01`];
  const NO_MES = (c: string) => `${c} >= ? AND ${c} < ? + INTERVAL 1 MONTH`;
  const [[d], trabalhos, extras, [h]] = await Promise.all([
    linhas(`SELECT SUM(visitas) AS visitas, SUM(checagens) AS checagens, SUM(falhas) AS falhas FROM site_dias WHERE site_id = ? AND ${NO_MES("dia")}`, [site.id, ...faixa]),
    linhas(`SELECT id, dia, texto FROM site_trabalhos WHERE site_id = ? AND ${NO_MES("dia")} ORDER BY dia, id`, [site.id, ...faixa]),
    linhas(`SELECT id, nome, DATE(feito_em - INTERVAL 3 HOUR) AS dia FROM extra_pedidos WHERE briefing_id = ? AND ${NO_MES("(feito_em - INTERVAL 3 HOUR)")}`, [site.briefingId ?? 0, ...faixa]),
    linhas(`SELECT COUNT(*) AS n FROM chamados WHERE briefing_id = ? AND status = 'resolvido' AND ${NO_MES("(atualizado_em - INTERVAL 3 HOUR)")}`, [site.briefingId ?? 0, ...faixa]),
  ]);
  const checagens = Number(d.checagens ?? 0);
  return {
    site: site.nome, mes,
    visitas: Number(d.visitas ?? 0) || null,
    // Para baixo: 99,96% não pode virar 100%.
    noAr: checagens ? Math.floor((1 - Number(d.falhas) / checagens) * 1000) / 10 : null,
    trabalhos: [...trabalhos.map((t) => ({ id: t.id as number, dia: t.dia as string, texto: t.texto as string })), ...extras.map((x) => ({ id: -x.id, dia: x.dia as string, texto: `Extra concluído: ${x.nome}` }))].sort((a, b) => a.dia.localeCompare(b.dia)),
    chamados: Number(h.n),
  };
}
export const anotarTrabalho = (siteId: number, dia: string, texto: string, por: string) => muda("INSERT INTO site_trabalhos (site_id, dia, texto, por) VALUES (?,?,?,?)", [siteId, dia, texto, por || "Conta principal"]);
export const apagarTrabalho = (siteId: number, id: number) => muda("DELETE FROM site_trabalhos WHERE id = ? AND site_id = ?", [id, siteId]);
export const temRelatorio = (r: Relatorio) => r.visitas !== null || r.noAr !== null || r.trabalhos.length > 0 || r.chamados > 0;

/** No começo do mês, avisa uma vez cada cliente de site cuidado que o relatório está pronto. */
export async function avisarRelatorios() {
  const mes = mesAnterior();
  const l = await linhas("SELECT s.id, s.nome, s.briefing_id, b.protocolo, b.email, b.cliente_id FROM sites s JOIN briefings b ON b.id = s.briefing_id WHERE b.cliente_id IS NOT NULL AND s.relatorio < ?", [mes]);
  for (const s of l) {
    if (!(await muda("UPDATE sites SET relatorio = ? WHERE id = ? AND relatorio < ?", [mes, s.id, mes])).affectedRows) continue;
    if (!temRelatorio(await relatorioDe({ id: s.id, nome: s.nome, briefingId: s.briefing_id }, mes))) continue;
    await avisarCliente({ email: s.email, clienteId: s.cliente_id }, `O relatório de ${nomeMes(mes)} está pronto`, `Veja como foi o mês do site ${s.nome}.`, `/cliente/pedido/${s.protocolo}/relatorio?mes=${mes}`);
  }
}
