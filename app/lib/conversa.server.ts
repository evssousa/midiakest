// Situação dos pedidos, recados e chamados. Tudo o que é do cliente recebe o id dele e filtra por ele.
import { iso, linhas, muda } from "./db.server.ts";
import type { Autor, ChamadoStatus, Evento, Mensagem, SituacaoId } from "./pedidos.ts";

export const TEXTO_MAX = 4000;
const LIMITE_HORA = 40;

// ───────────── Pedidos ─────────────

/** Muda a situação e registra no histórico. Com `de`, só muda se o pedido ainda estiver naquela situação. */
export async function mudarSituacao(briefingId: number, para: SituacaoId, autor: Autor, texto = "", de?: SituacaoId): Promise<boolean> {
  const r = de ? await muda("UPDATE briefings SET status = ? WHERE id = ? AND status = ?", [para, briefingId, de]) : await muda("UPDATE briefings SET status = ? WHERE id = ?", [para, briefingId]);
  if (!r.affectedRows) return false;
  await muda("INSERT INTO pedido_eventos (briefing_id, status, autor, texto, criado_em) VALUES (?,?,?,?,UTC_TIMESTAMP())", [briefingId, para, autor, texto || null]);
  return true;
}

export async function enviarPrototipo(briefingId: number, url: string, texto: string) {
  await muda("UPDATE briefings SET prototipo_url = ? WHERE id = ?", [url, briefingId]);
  return mudarSituacao(briefingId, "feedback", "agencia", texto);
}

export async function eventosDe(briefingId: number): Promise<Evento[]> {
  const l = await linhas("SELECT * FROM pedido_eventos WHERE briefing_id = ? ORDER BY id DESC LIMIT 200", [briefingId]);
  return l.map((e) => ({ id: e.id, status: e.status, autor: e.autor, texto: e.texto ?? "", criadoEm: iso(e.criado_em) }));
}

export async function pedidosDoCliente(clienteId: number) {
  const l = await linhas(
    "SELECT b.id, b.protocolo, b.empresa, b.tipo, b.status, b.criado_em, (SELECT COUNT(*) FROM mensagens m WHERE m.briefing_id = b.id AND m.autor = 'agencia' AND m.lida = 0) AS novas FROM briefings b WHERE b.cliente_id = ? ORDER BY b.id DESC",
    [clienteId],
  );
  return l.map((b) => ({ id: b.id as number, protocolo: b.protocolo as string, empresa: b.empresa as string, tipo: b.tipo as string, status: b.status as string, novas: Number(b.novas), criadoEm: iso(b.criado_em) }));
}

/** Id do pedido, só se for deste cliente. Toda tela e ação do cliente passa por aqui. */
export async function idDoPedido(protocolo: string, clienteId: number): Promise<number | null> {
  return (await linhas("SELECT id FROM briefings WHERE protocolo = ? AND cliente_id = ?", [protocolo, clienteId]))[0]?.id ?? null;
}

// ───────────── Mensagens ─────────────

type Onde = { briefing: number } | { chamado: number };
const coluna = (o: Onde): [string, number] => ("briefing" in o ? ["briefing_id", o.briefing] : ["chamado_id", o.chamado]);

/** Lê a conversa e marca como lido o que veio do outro lado. */
export async function lerMensagens(onde: Onde, leitor: Autor): Promise<Mensagem[]> {
  const [col, id] = coluna(onde);
  const l = await linhas(`SELECT id, autor, texto, criado_em FROM mensagens WHERE ${col} = ? ORDER BY id DESC LIMIT 300`, [id]);
  await muda(`UPDATE mensagens SET lida = 1 WHERE ${col} = ? AND autor <> ? AND lida = 0`, [id, leitor]);
  return l.reverse().map((m) => ({ id: m.id, autor: m.autor, texto: m.texto, criadoEm: iso(m.criado_em) }));
}

/** Devolve o erro para mostrar, ou null quando gravou. */
export async function escrever(onde: Onde, autor: Autor, texto: string): Promise<string | null> {
  const t = texto.trim();
  if (!t) return "Escreva a mensagem antes de enviar.";
  if (t.length > TEXTO_MAX) return `A mensagem passou de ${TEXTO_MAX} caracteres. Divida em duas.`;
  const [col, id] = coluna(onde);
  if (autor === "cliente") {
    const [n] = await linhas(`SELECT COUNT(*) AS n FROM mensagens WHERE ${col} = ? AND autor = 'cliente' AND criado_em > UTC_TIMESTAMP() - INTERVAL 1 HOUR`, [id]);
    if (Number(n.n) >= LIMITE_HORA) return "Você enviou muitas mensagens em pouco tempo. Espere um pouco e tente de novo.";
  }
  await muda(`INSERT INTO mensagens (${col}, autor, texto, criado_em) VALUES (?,?,?,UTC_TIMESTAMP())`, [id, autor, t]);
  if ("chamado" in onde) await muda("UPDATE chamados SET status = ?, atualizado_em = UTC_TIMESTAMP() WHERE id = ?", [autor === "agencia" ? "respondido" : "aberto", id]);
  return null;
}

// ───────────── Chamados ─────────────

export interface Chamado {
  id: number;
  clienteId: number;
  cliente: string;
  email: string;
  empresa: string;
  protocolo: string;
  briefingId: number | null;
  assunto: string;
  status: ChamadoStatus;
  novas: number;
  criadoEm: string;
  atualizadoEm: string;
}

async function buscarChamados(filtro: string, v: (string | number)[], leitor: Autor): Promise<Chamado[]> {
  const l = await linhas(
    `SELECT h.*, c.nome, c.email, b.empresa, b.protocolo,
       (SELECT COUNT(*) FROM mensagens m WHERE m.chamado_id = h.id AND m.autor <> ? AND m.lida = 0) AS novas
     FROM chamados h JOIN clientes c ON c.id = h.cliente_id LEFT JOIN briefings b ON b.id = h.briefing_id
     WHERE ${filtro} ORDER BY h.status = 'resolvido', h.atualizado_em DESC LIMIT 300`,
    [leitor, ...v],
  );
  return l.map((h) => ({
    id: h.id, clienteId: h.cliente_id, cliente: h.nome, email: h.email, empresa: h.empresa ?? "", protocolo: h.protocolo ?? "", briefingId: h.briefing_id,
    assunto: h.assunto, status: h.status, novas: Number(h.novas), criadoEm: iso(h.criado_em), atualizadoEm: iso(h.atualizado_em),
  }));
}
export const chamadosDoCliente = (clienteId: number) => buscarChamados("h.cliente_id = ?", [clienteId], "cliente");
export const chamadoDoCliente = async (id: number, clienteId: number): Promise<Chamado | undefined> => (await buscarChamados("h.id = ? AND h.cliente_id = ?", [id, clienteId], "cliente"))[0];
export const todosChamados = () => buscarChamados("1 = 1", [], "agencia");
export const chamado = async (id: number): Promise<Chamado | undefined> => (await buscarChamados("h.id = ?", [id], "agencia"))[0];

export async function abrirChamado(clienteId: number, assunto: string, texto: string, briefingId: number | null): Promise<{ id: number } | { erro: string }> {
  const a = assunto.trim().slice(0, 160);
  if (!a) return { erro: "Escreva o assunto do chamado." };
  if (!texto.trim()) return { erro: "Conte o que está acontecendo." };
  if (texto.trim().length > TEXTO_MAX) return { erro: `A descrição passou de ${TEXTO_MAX} caracteres. Encurte e envie de novo.` };
  const [n] = await linhas("SELECT COUNT(*) AS n FROM chamados WHERE cliente_id = ? AND criado_em > UTC_TIMESTAMP() - INTERVAL 1 DAY", [clienteId]);
  if (Number(n.n) >= 10) return { erro: "Você já abriu 10 chamados hoje. Continue a conversa em um deles." };
  const r = await muda("INSERT INTO chamados (cliente_id, briefing_id, assunto, criado_em, atualizado_em) VALUES (?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP())", [clienteId, briefingId, a]);
  await escrever({ chamado: r.insertId }, "cliente", texto);
  return { id: r.insertId };
}
export const mudarChamado = (id: number, status: ChamadoStatus) => muda("UPDATE chamados SET status = ?, atualizado_em = UTC_TIMESTAMP() WHERE id = ?", [status, id]);

/** O que espera pela agência, para os avisos no menu do painel. */
export async function pendencias() {
  const [r] = await linhas(
    "SELECT (SELECT COUNT(*) FROM chamados WHERE status = 'aberto') AS chamados, (SELECT COUNT(DISTINCT briefing_id) FROM mensagens WHERE briefing_id IS NOT NULL AND autor = 'cliente' AND lida = 0) AS recados",
  );
  return { chamados: Number(r.chamados), recados: Number(r.recados) };
}
