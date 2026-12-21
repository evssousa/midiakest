// Pedidos (briefings) e tabela de preços, no MariaDB.
import { randomInt } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import type { Fora, Respostas } from "./briefing.ts";
import type { Conferencia } from "./conferencia.ts";
import { iso, linhas, muda, temBanco } from "./db.server.ts";
import { desativados, normalizar, type Estimativa, type Precos } from "./precos.ts";

export interface Briefing {
  id: number;
  protocolo: string;
  clienteId: number | null;
  status: string;
  nome: string;
  empresa: string;
  whatsapp: string;
  email: string;
  tipo: string;
  plano: string;
  respostas: Respostas;
  origem: Record<string, string>;
  /** O orçamento que valia no envio. Vazio quando ele estava desligado. */
  estimativa: Estimativa | null;
  prototipo: string;
  notas: string;
  /** Quem cuida. 0: conta principal. null: quem tiver a função. */
  responsavel: number | null;
  /** Data combinada na equipe para o próximo passo. O cliente não vê. */
  prazo: string;
  conferencia: Conferencia;
  indicadoPor: number | null;
  criadoEm: string;
}

const linha = (r: RowDataPacket): Briefing => ({
  id: r.id,
  protocolo: r.protocolo,
  clienteId: r.cliente_id,
  status: r.status,
  nome: r.nome,
  empresa: r.empresa,
  whatsapp: r.whatsapp,
  email: r.email,
  tipo: r.tipo,
  plano: r.plano,
  respostas: JSON.parse(r.respostas),
  origem: r.origem ? JSON.parse(r.origem) : {},
  estimativa: r.estimativa ? JSON.parse(r.estimativa) : null,
  prototipo: r.prototipo_url ?? "",
  notas: r.notas ?? "",
  responsavel: r.responsavel,
  prazo: r.prazo ?? "",
  conferencia: r.conferencia ? JSON.parse(r.conferencia) : {},
  indicadoPor: r.indicado_por,
  criadoEm: iso(r.criado_em),
});

// Sem letras e números que se confundem (0/O, 1/I).
const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const novoProtocolo = () => `MK${Array.from({ length: 6 }, () => ALFA[randomInt(ALFA.length)]).join("")}`;

export async function criarBriefing(r: Respostas, origem: Record<string, string>, estimativa: Estimativa | null, clienteId: number | null = null, indicadoPor: number | null = null): Promise<{ id: number; protocolo: string }> {
  const protocolo = novoProtocolo();
  const s = (k: string) => String(r[k] ?? "");
  const res = await muda(
    "INSERT INTO briefings (protocolo, cliente_id, indicado_por, nome, empresa, whatsapp, email, tipo, plano, respostas, origem, estimativa, criado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP())",
    [protocolo, clienteId, indicadoPor, s("nome"), s("empresa"), s("whatsapp"), s("email"), s("tipo"), s("plano"), JSON.stringify(r), JSON.stringify(origem), estimativa && JSON.stringify(estimativa)],
  );
  return { id: res.insertId, protocolo };
}

export async function listarBriefings(): Promise<(Briefing & { novas: number; extras: number })[]> {
  const l = await linhas("SELECT b.*, (SELECT COUNT(*) FROM mensagens m WHERE m.briefing_id = b.id AND m.autor = 'cliente' AND m.lida = 0) AS novas, (SELECT COUNT(*) FROM extra_pedidos x JOIN cobrancas c ON c.id = x.cobranca_id WHERE x.briefing_id = b.id AND x.feito_em IS NULL AND c.status = 'paga') AS extras FROM briefings b ORDER BY b.criado_em DESC, b.id DESC LIMIT 500");
  return l.map((r) => ({ ...linha(r), novas: Number(r.novas), extras: Number(r.extras) }));
}

export async function pegarBriefing(id: number): Promise<Briefing | undefined> {
  const [r] = await linhas("SELECT * FROM briefings WHERE id = ?", [id]);
  return r && linha(r);
}

export const gravarNotas = (id: number, notas: string) => muda("UPDATE briefings SET notas = ? WHERE id = ?", [notas, id]);
export const gravarConferencia = (id: number, c: Conferencia) => muda("UPDATE briefings SET conferencia = ? WHERE id = ?", [JSON.stringify(c), id]);
/** Mudar o prazo libera um aviso novo. */
export const gravarResponsavel = (id: number, responsavel: number | null, prazo: string | null) =>
  muda("UPDATE briefings SET responsavel = ?, prazo_avisado = IF(prazo <=> ?, prazo_avisado, NULL), prazo = ? WHERE id = ?", [responsavel, prazo, prazo, id]);
export const apagarBriefing = (id: number) => muda("DELETE FROM briefings WHERE id = ?", [id]);

// ───────────── Preços do orçamento ─────────────

let guardado: { precos: Precos; ate: number } | undefined;

/** Lê a tabela (memória de 1 minuto). Se o banco falhar, o erro sobe: quem chama decide. */
export async function pegarPrecos(): Promise<Precos> {
  if (guardado && guardado.ate > Date.now()) return guardado.precos;
  const [r] = await linhas("SELECT valor FROM configuracoes WHERE chave = 'precos'");
  const precos = normalizar(r && JSON.parse(r.valor));
  guardado = { precos, ate: Date.now() + 60_000 };
  return precos;
}

/** Só devolve a tabela quando o orçamento está ligado. Nunca derruba a página: sem banco, o site segue sem ele. Não mandar a tabela para o navegador. */
export async function precosPublicos(): Promise<Precos | null> {
  if (!temBanco()) return null;
  try {
    const p = await pegarPrecos();
    return p.ativo ? p : null;
  } catch (err) {
    console.error("[precos] não leu a tabela:", (err as Error).message);
    return null;
  }
}

/** O que sai do briefing e das listas de serviços, com o orçamento ligado ou não. Sem banco, nada sai. */
export async function foraDoSite(): Promise<Fora> {
  if (!temBanco()) return { tipos: [], recursos: [] };
  try {
    return desativados(await pegarPrecos());
  } catch (err) {
    console.error("[precos] não leu os desativados:", (err as Error).message);
    return { tipos: [], recursos: [] };
  }
}

export async function gravarPrecos(p: Precos) {
  await muda("INSERT INTO configuracoes (chave, valor) VALUES ('precos', ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", [JSON.stringify(p)]);
  guardado = undefined;
}
