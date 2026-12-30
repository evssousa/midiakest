// Situação dos pedidos, recados e chamados. Tudo o que é do cliente recebe o id dele e filtra por ele.
import { erroArquivos } from "./arquivos.ts";
import { arquivosDas, cabeNaConversa, gravarArquivo, prepararArquivo } from "./arquivos.server.ts";
import { iso, linhas, muda, transacao } from "./db.server.ts";
import { erroConta, TEXTO_MAX, type Autor, type ChamadoStatus, type Evento, type Mensagem, type Nota, type SituacaoId } from "./pedidos.ts";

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
    "SELECT b.id, b.protocolo, b.empresa, b.tipo, b.status, b.criado_em, JSON_VALUE(COALESCE(b.origem, '{}'), '$.existente') IS NOT NULL AS existente, (SELECT COUNT(*) FROM mensagens m WHERE m.briefing_id = b.id AND m.autor = 'agencia' AND m.lida = 0) AS novas FROM briefings b WHERE b.cliente_id = ? ORDER BY b.id DESC",
    [clienteId],
  );
  return l.map((b) => ({ id: b.id as number, protocolo: b.protocolo as string, empresa: b.empresa as string, tipo: b.tipo as string, status: b.status as string, novas: Number(b.novas), existente: Boolean(b.existente), criadoEm: iso(b.criado_em) }));
}

/** Recados da agência que o cliente ainda não abriu. */
export const recadosNovos = async (briefingId: number) => Number((await linhas("SELECT COUNT(*) AS n FROM mensagens WHERE briefing_id = ? AND autor = 'agencia' AND lida = 0", [briefingId]))[0].n);

/** Id do pedido, só se for deste cliente. Toda tela e ação do cliente passa por aqui. */
export async function idDoPedido(protocolo: string, clienteId: number): Promise<number | null> {
  return (await linhas("SELECT id FROM briefings WHERE protocolo = ? AND cliente_id = ?", [protocolo, clienteId]))[0]?.id ?? null;
}

// ───────────── Mensagens ─────────────

/** Recados do cliente que ninguém da agência abriu. */
export const recadosDoCliente = async (briefingId: number) => Number((await linhas("SELECT COUNT(*) AS n FROM mensagens WHERE briefing_id = ? AND autor = 'cliente' AND lida = 0", [briefingId]))[0].n);

type Onde = { briefing: number } | { chamado: number };
const coluna = (o: Onde): [string, number] => ("briefing" in o ? ["briefing_id", o.briefing] : ["chamado_id", o.chamado]);

/** Lê a conversa e, com `marcar`, deixa como lido o que veio do outro lado. O cliente vê só o primeiro nome de quem respondeu. */
export async function lerMensagens(onde: Onde, leitor: Autor, marcar = true): Promise<Mensagem[]> {
  const [col, id] = coluna(onde);
  const l = await linhas(`SELECT id, autor, por, texto, criado_em FROM mensagens WHERE ${col} = ? ORDER BY id DESC LIMIT 300`, [id]);
  if (marcar) await muda(`UPDATE mensagens SET lida = 1 WHERE ${col} = ? AND autor <> ? AND lida = 0`, [id, leitor]);
  const anexos = await arquivosDas(l.map((m) => m.id));
  return l.reverse().map((m) => ({ id: m.id, autor: m.autor, por: leitor === "cliente" ? m.por.split(" ")[0] : m.por, texto: m.texto, arquivos: anexos.get(m.id) ?? [], criadoEm: iso(m.criado_em) }));
}

/** Devolve o erro para mostrar, ou null quando gravou. */
export async function escrever(onde: Onde, autor: Autor, texto: string, por = "", arquivos: File[] = []): Promise<string | null> {
  const t = texto.trim();
  if (!t && !arquivos.length) return "Escreva a mensagem antes de enviar.";
  if (t.length > TEXTO_MAX) return `A mensagem passou de ${TEXTO_MAX} caracteres. Divida em duas.`;
  const erro = erroArquivos(arquivos);
  if (erro) return erro;
  const [col, id] = coluna(onde);
  if (arquivos.length && !(await cabeNaConversa(col as "briefing_id" | "chamado_id", id, arquivos.reduce((s, a) => s + a.size, 0)))) return "Esta conversa já tem muitos arquivos. Envie um link do Google Drive no lugar.";
  if (autor === "cliente") {
    const [n] = await linhas(`SELECT COUNT(*) AS n FROM mensagens WHERE ${col} = ? AND autor = 'cliente' AND criado_em > UTC_TIMESTAMP() - INTERVAL 1 HOUR`, [id]);
    if (Number(n.n) >= LIMITE_HORA) return "Você enviou muitas mensagens em pouco tempo. Espere um pouco e tente de novo.";
  }
  const prontos: Awaited<ReturnType<typeof prepararArquivo>>[] = [];
  for (const a of arquivos) prontos.push(await prepararArquivo(a));
  await transacao(async () => {
    const { insertId } = await muda(`INSERT INTO mensagens (${col}, autor, por, texto, criado_em) VALUES (?,?,?,?,UTC_TIMESTAMP())`, [id, autor, por, t]);
    for (const a of prontos) await gravarArquivo(insertId, a);
    if ("chamado" in onde) await muda("UPDATE chamados SET status = ?, atualizado_em = UTC_TIMESTAMP() WHERE id = ?", [autor === "agencia" ? "respondido" : "aberto", id]);
  });
  return null;
}
/** O que vai no aviso de uma mensagem nova. */
export const resumoMensagem = (texto: string, arquivos: number) => texto.trim() || (arquivos === 1 ? "Enviou um arquivo." : `Enviou ${arquivos} arquivos.`);

// ───────────── Chamados ─────────────

export interface Chamado {
  id: number;
  /** null: pessoa sem conta, que responde pelo endereço secreto da conversa. */
  clienteId: number | null;
  cliente: string;
  email: string;
  empresa: string;
  protocolo: string;
  briefingId: number | null;
  assunto: string;
  /** Cópia do que a pessoa falou com o assistente antes de abrir. */
  conversa: string;
  status: ChamadoStatus;
  novas: number;
  /** Quem cuida. 0: conta principal. null: ninguém em especial. */
  responsavel: number | null;
  /** De 1 a 5, dada por quem abriu o chamado. */
  nota: number | null;
  notaTexto: string;
  criadoEm: string;
  atualizadoEm: string;
}

async function buscarChamados(filtro: string, v: (string | number)[], leitor: Autor): Promise<Chamado[]> {
  const l = await linhas(
    `SELECT h.*, COALESCE(c.nome, h.nome) AS pessoa, COALESCE(c.email, h.email) AS contato, b.empresa, b.protocolo,
       (SELECT COUNT(*) FROM mensagens m WHERE m.chamado_id = h.id AND m.autor <> ? AND m.lida = 0) AS novas
     FROM chamados h LEFT JOIN clientes c ON c.id = h.cliente_id LEFT JOIN briefings b ON b.id = h.briefing_id
     WHERE ${filtro} ORDER BY h.status = 'resolvido', h.atualizado_em DESC LIMIT 300`,
    [leitor, ...v],
  );
  return l.map((h) => ({
    id: h.id, clienteId: h.cliente_id, cliente: h.pessoa, email: h.contato, empresa: h.empresa ?? "", protocolo: h.protocolo ?? "", briefingId: h.briefing_id,
    assunto: h.assunto, conversa: h.conversa ?? "", status: h.status, novas: Number(h.novas), responsavel: h.responsavel, nota: h.nota, notaTexto: h.nota_texto, criadoEm: iso(h.criado_em), atualizadoEm: iso(h.atualizado_em),
  }));
}
export const chamadosDoCliente = (clienteId: number) => buscarChamados("h.cliente_id = ?", [clienteId], "cliente");
export const chamadoDoCliente = async (id: number, clienteId: number): Promise<Chamado | undefined> => (await buscarChamados("h.id = ? AND h.cliente_id = ?", [id, clienteId], "cliente"))[0];
export const todosChamados = () => buscarChamados("1 = 1", [], "agencia");
export const chamado = async (id: number): Promise<Chamado | undefined> => (await buscarChamados("h.id = ?", [id], "agencia"))[0];

function erroChamado(assunto: string, texto: string): string | null {
  if (!assunto) return "Escreva o assunto.";
  if (!texto.trim()) return "Conte o que está acontecendo.";
  if (texto.trim().length > TEXTO_MAX) return `A descrição passou de ${TEXTO_MAX} caracteres. Encurte e envie de novo.`;
  return null;
}
async function gravarChamado(c: { clienteId: number | null; nome?: string; email?: string; briefingId: number | null; assunto: string; texto: string; conversa: string | null }, arquivos: File[] = []) {
  const r = await muda("INSERT INTO chamados (cliente_id, nome, email, briefing_id, assunto, conversa, criado_em, atualizado_em) VALUES (?,?,?,?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP())", [c.clienteId, c.nome ?? "", c.email ?? "", c.briefingId, c.assunto, c.conversa]);
  await escrever({ chamado: r.insertId }, "cliente", c.texto, "", arquivos);
  return { id: r.insertId };
}

export async function abrirChamado(clienteId: number, assunto: string, texto: string, briefingId: number | null, conversa: string | null = null, arquivos: File[] = []): Promise<{ id: number } | { erro: string }> {
  const a = assunto.trim().slice(0, 160);
  const erro = erroChamado(a, texto) ?? erroArquivos(arquivos);
  if (erro) return { erro };
  const [n] = await linhas("SELECT COUNT(*) AS n FROM chamados WHERE cliente_id = ? AND criado_em > UTC_TIMESTAMP() - INTERVAL 1 DAY", [clienteId]);
  if (Number(n.n) >= 10) return { erro: "Você já fez 10 pedidos de ajuda hoje. Continue a conversa em um deles." };
  return gravarChamado({ clienteId, briefingId, assunto: a, texto, conversa }, arquivos);
}

/** Chamado de quem não tem conta. O limite por pessoa fica na página, que conhece o endereço de rede. */
export async function abrirChamadoVisitante(v: { nome: string; email: string; texto: string; conversa: string | null }): Promise<{ id: number } | { erro: string }> {
  const nome = v.nome.trim().slice(0, 120);
  const email = v.email.trim().toLowerCase().slice(0, 190);
  const assunto = assuntoDe(v.texto);
  const erro = erroConta({ nome, email }) ?? (v.texto.trim() ? erroChamado(assunto, v.texto) : "Escreva a sua mensagem.");
  return erro ? { erro } : gravarChamado({ clienteId: null, nome, email, briefingId: null, assunto, texto: v.texto, conversa: v.conversa });
}
/** O começo da mensagem, para quem não escreveu um assunto. */
export function assuntoDe(texto: string) {
  const t = texto.trim().replace(/\s+/g, " ");
  return t.length <= 70 ? t : `${t.slice(0, 70).replace(/\s\S*$/, "")}...`;
}
export const chamadoDoVisitante = async (id: number): Promise<Chamado | undefined> => (await buscarChamados("h.id = ? AND h.cliente_id IS NULL", [id], "cliente"))[0];
/** Só os de quem não tem conta: os dos clientes somem junto com a conta. */
export const apagarChamadoVisitante = (id: number) => muda("DELETE FROM chamados WHERE id = ? AND cliente_id IS NULL", [id]);
export const mudarChamado = (id: number, status: ChamadoStatus) => muda("UPDATE chamados SET status = ?, atualizado_em = UTC_TIMESTAMP() WHERE id = ?", [status, id]);

/** Nota de quem abriu o chamado. Só depois de resolvido, e uma vez. */
export const avaliarChamado = async (id: number, nota: number, texto: string) =>
  Number.isInteger(nota) && nota >= 1 && nota <= 5 && (await muda("UPDATE chamados SET nota = ?, nota_texto = ? WHERE id = ? AND status = 'resolvido' AND nota IS NULL", [nota, texto.trim().slice(0, 1000), id])).affectedRows > 0;
export async function mediaDasNotas() {
  const [r] = await linhas("SELECT AVG(nota) AS media, COUNT(nota) AS n FROM chamados WHERE criado_em > UTC_TIMESTAMP() - INTERVAL 90 DAY");
  return Number(r.n) ? { media: Number(r.media), n: Number(r.n) } : null;
}

/** Notas internas: nenhuma leitura do cliente passa por esta tabela. */
export async function notasDo(chamadoId: number): Promise<Nota[]> {
  return (await linhas("SELECT * FROM chamado_notas WHERE chamado_id = ? ORDER BY id", [chamadoId])).map((n) => ({ id: n.id, por: n.por, texto: n.texto, criadoEm: iso(n.criado_em) }));
}
export const anotarChamado = (chamadoId: number, por: string, texto: string) => muda("INSERT INTO chamado_notas (chamado_id, por, texto, criado_em) VALUES (?,?,?,UTC_TIMESTAMP())", [chamadoId, por || "Conta principal", texto.slice(0, TEXTO_MAX)]);
export const passarChamado = (id: number, para: number | null) => muda("UPDATE chamados SET responsavel = ? WHERE id = ?", [para, id]);

/** O que espera pela agência, para os avisos no menu do painel. `eu`: conta os chamados passados para esta pessoa. */
export async function pendencias(eu = -1) {
  const [r] = await linhas(
    "SELECT (SELECT COUNT(*) FROM chamados WHERE status = 'aberto') AS chamados, (SELECT COUNT(*) FROM chamados WHERE status = 'aberto' AND responsavel = ?) AS meus, (SELECT COUNT(*) FROM chamados WHERE responsavel = ?) AS passados, (SELECT COUNT(DISTINCT briefing_id) FROM mensagens WHERE briefing_id IS NOT NULL AND autor = 'cliente' AND lida = 0) AS recados",
    [eu, eu],
  );
  return { chamados: Number(r.chamados), meus: Number(r.meus), passados: Number(r.passados), recados: Number(r.recados) };
}
