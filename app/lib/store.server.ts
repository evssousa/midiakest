// Pedidos (briefings) e tabela de preços, no MariaDB.
import { randomInt } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import type { Respostas } from "./briefing.ts";
import { iso, linhas, muda, temBanco } from "./db.server.ts";
import { normalizar, type Estimativa, type Precos } from "./precos.ts";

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
  /** O valor simulado que valia no envio. Vazio quando a simulação estava desligada. */
  estimativa: Estimativa | null;
  prototipo: string;
  notas: string;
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
  criadoEm: iso(r.criado_em),
});

// Sem letras e números que se confundem (0/O, 1/I).
const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const novoProtocolo = () => `MK${Array.from({ length: 6 }, () => ALFA[randomInt(ALFA.length)]).join("")}`;

export async function criarBriefing(r: Respostas, origem: Record<string, string>, estimativa: Estimativa | null, clienteId: number | null = null): Promise<{ id: number; protocolo: string }> {
  const protocolo = novoProtocolo();
  const s = (k: string) => String(r[k] ?? "");
  const res = await muda(
    "INSERT INTO briefings (protocolo, cliente_id, nome, empresa, whatsapp, email, tipo, plano, respostas, origem, estimativa, criado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP())",
    [protocolo, clienteId, s("nome"), s("empresa"), s("whatsapp"), s("email"), s("tipo"), s("plano"), JSON.stringify(r), JSON.stringify(origem), estimativa && JSON.stringify(estimativa)],
  );
  return { id: res.insertId, protocolo };
}

export async function listarBriefings(): Promise<(Briefing & { novas: number })[]> {
  const l = await linhas("SELECT b.*, (SELECT COUNT(*) FROM mensagens m WHERE m.briefing_id = b.id AND m.autor = 'cliente' AND m.lida = 0) AS novas FROM briefings b ORDER BY b.criado_em DESC, b.id DESC LIMIT 500");
  return l.map((r) => ({ ...linha(r), novas: Number(r.novas) }));
}

export async function pegarBriefing(id: number): Promise<Briefing | undefined> {
  const [r] = await linhas("SELECT * FROM briefings WHERE id = ?", [id]);
  return r && linha(r);
}

export const gravarNotas = (id: number, notas: string) => muda("UPDATE briefings SET notas = ? WHERE id = ?", [notas, id]);
export const apagarBriefing = (id: number) => muda("DELETE FROM briefings WHERE id = ?", [id]);

// ───────────── Preços da simulação ─────────────

let guardado: { precos: Precos; ate: number } | undefined;

/** Lê a tabela (memória de 1 minuto). Se o banco falhar, o erro sobe: quem chama decide. */
export async function pegarPrecos(): Promise<Precos> {
  if (guardado && guardado.ate > Date.now()) return guardado.precos;
  const [r] = await linhas("SELECT valor FROM configuracoes WHERE chave = 'precos'");
  const precos = normalizar(r && JSON.parse(r.valor));
  guardado = { precos, ate: Date.now() + 60_000 };
  return precos;
}

/** Só devolve a tabela quando a simulação está ligada. Nunca derruba a página: sem banco, o site segue sem simulação. */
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

export async function gravarPrecos(p: Precos) {
  await muda("INSERT INTO configuracoes (chave, valor) VALUES ('precos', ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", [JSON.stringify(p)]);
  guardado = undefined;
}
