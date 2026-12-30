// Proposta, contrato, cobranças e mensalidades. Cada passo muda o registro e a situação do pedido na mesma transação.
import { createHash, randomBytes } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { CONTRATACAO_VAZIA, montarContrato, pendenciasContrato, type Contratacao, type Proposta } from "./contrato.ts";
import { mudarSituacao } from "./conversa.server.ts";
import { iso, linhas, muda, transacao } from "./db.server.ts";
import { creditarIndicacao, descontoDe, devolverCredito } from "./indicacoes.server.ts";
import { hoje, maisDias, mesesACobrar, MULTA, multaDe, nomeMes, parcelas, proximoMes, type Cobranca } from "./financeiro.ts";
import type { SituacaoId } from "./pedidos.ts";
import { absoluteUrl } from "./site.ts";
import { zapCobranca, zapPara } from "./zap.ts";
import type { DadosRecibo } from "./recibo.ts";

// ───────────── Ajustes da agência ─────────────

export async function lerContratacao(): Promise<Contratacao> {
  const [r] = await linhas("SELECT valor FROM configuracoes WHERE chave = 'contratacao'");
  const c: Contratacao = { ...CONTRATACAO_VAZIA, ...(r ? JSON.parse(r.valor) : {}) };
  // Mesmo ligado, só vale se nada estiver faltando.
  return { ...c, liberado: c.liberado && pendenciasContrato(c).length === 0 };
}
export const gravarContratacao = (c: Contratacao) =>
  muda("INSERT INTO configuracoes (chave, valor) VALUES ('contratacao', ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", [JSON.stringify(c)]);

// ───────────── Proposta ─────────────

const proposta = (r: RowDataPacket): Proposta => ({ id: r.id, plano: r.plano, escopo: r.escopo, prazo: r.prazo, valor: r.valor, desconto: r.desconto ?? 0, mensal: r.mensal, entregue: r.valor_entregue ?? 0, validade: r.validade, status: r.status, criadoEm: iso(r.criado_em) });

export async function propostaAtual(briefingId: number): Promise<Proposta | null> {
  const [r] = await linhas("SELECT * FROM propostas WHERE briefing_id = ? ORDER BY id DESC LIMIT 1", [briefingId]);
  return r ? proposta(r) : null;
}

/** Pedidos com proposta enviada que passou da validade: o cliente não consegue mais aceitar. */
export const propostasVencidas = async (): Promise<number[]> => (await linhas("SELECT briefing_id FROM propostas WHERE status = 'enviada' AND validade < ?", [hoje()])).map((p) => p.briefing_id);

/** Envia uma proposta no lugar da anterior. Depois do contrato assinado, não muda mais. `valor` e `entregue` são os cheios: o desconto de indicação sai aqui, igual nos dois. */
export const enviarProposta = (briefingId: number, p: Pick<Proposta, "plano" | "escopo" | "prazo" | "valor" | "mensal" | "validade"> & { entregue?: number }) =>
  transacao(async () => {
    await linhas("SELECT id FROM briefings WHERE id = ? FOR UPDATE", [briefingId]);
    if (await contratoDe(briefingId)) return false;
    await muda("UPDATE propostas SET status = 'substituida' WHERE briefing_id = ? AND status IN ('enviada', 'aceita')", [briefingId]);
    const desconto = Math.min(await descontoDe(briefingId, p.valor), p.valor - 1);
    await muda("INSERT INTO propostas (briefing_id, plano, escopo, prazo, valor, desconto, valor_entregue, mensal, validade, criado_em) VALUES (?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP())", [briefingId, p.plano, p.escopo, p.prazo, p.valor - desconto, desconto, p.plano === "gestao" && p.entregue ? p.entregue - desconto : 0, p.plano === "gestao" ? p.mensal : 0, p.validade]);
    return mudarSituacao(briefingId, "proposta", "agencia");
  });

/** Aceitar ou pedir mudança. Vale uma vez, só para a proposta que a pessoa viu e dentro da validade. */
export const responderProposta = (briefingId: number, propostaId: number, aceita: boolean, texto = ""): Promise<string | null> =>
  transacao(async () => {
    const [p] = await linhas("SELECT * FROM propostas WHERE id = ? AND briefing_id = ? FOR UPDATE", [propostaId, briefingId]);
    if (!p || p.status !== "enviada") return "Esta proposta já foi respondida ou trocada por outra. Atualize a página.";
    if (aceita && p.validade < hoje()) return "Esta proposta venceu. Peça uma nova nos recados.";
    await muda("UPDATE propostas SET status = ?, respondido_em = UTC_TIMESTAMP() WHERE id = ?", [aceita ? "aceita" : "recusada", propostaId]);
    await mudarSituacao(briefingId, aceita ? "assinatura" : "analise", "cliente", aceita ? "Proposta aceita." : texto);
    return null;
  });

// ───────────── Contrato ─────────────

export interface DadosLegais {
  nome: string;
  documento: string;
  endereco: string;
}
export async function dadosLegais(clienteId: number): Promise<DadosLegais | null> {
  const [c] = await linhas("SELECT nome_legal, documento, endereco FROM clientes WHERE id = ?", [clienteId]);
  return c?.documento && c.nome_legal && c.endereco ? { nome: c.nome_legal, documento: c.documento, endereco: c.endereco } : null;
}
export const gravarDadosLegais = (clienteId: number, d: DadosLegais) => muda("UPDATE clientes SET nome_legal = ?, documento = ?, endereco = ? WHERE id = ?", [d.nome, d.documento, d.endereco, clienteId]);

export interface Contrato {
  id: number;
  texto: string;
  hash: string;
  nome: string;
  documento: string;
  email: string;
  ip: string;
  navegador: string;
  assinadoEm: string;
}
export async function contratoDe(briefingId: number): Promise<Contrato | null> {
  const [r] = await linhas("SELECT * FROM contratos WHERE briefing_id = ? ORDER BY id DESC LIMIT 1", [briefingId]);
  return r ? { id: r.id, texto: r.texto, hash: r.hash, nome: r.nome, documento: r.documento, email: r.email, ip: r.ip, navegador: r.navegador, assinadoEm: iso(r.assinado_em) } : null;
}
const hashTexto = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");

/** O texto pronto para ler e assinar, com a impressão digital dele. null: ainda falta algo. */
export async function contratoParaAssinar(b: { id: number; protocolo: string }, cliente: { id: number; email: string }) {
  const [c, p, d] = await Promise.all([lerContratacao(), propostaAtual(b.id), dadosLegais(cliente.id)]);
  if (!c.liberado || p?.status !== "aceita" || !d) return null;
  const texto = montarContrato(c, { protocolo: b.protocolo, plano: p.plano, escopo: p.escopo, prazo: p.prazo, valor: p.valor, mensal: p.mensal, entregue: p.entregue, cliente: { ...d, email: cliente.email } });
  return { texto, hash: hashTexto(texto), proposta: p, dados: d, dias: c.diasParcela };
}

/** Assina o texto que a pessoa leu: se algo mudou depois que a tela abriu, o código não confere e nada é gravado. */
export const assinar = (b: { id: number; protocolo: string }, cliente: { id: number; email: string }, hashLido: string, prova: { ip: string; navegador: string }): Promise<string | null> =>
  transacao(async () => {
    const [t] = await linhas("SELECT status FROM briefings WHERE id = ? FOR UPDATE", [b.id]);
    if (t?.status !== "assinatura" || (await contratoDe(b.id))) return "Este termo já foi assinado ou não está mais disponível. Atualize a página.";
    const c = await contratoParaAssinar(b, cliente);
    if (!c || c.hash !== hashLido) return "O texto do termo mudou depois que você abriu a página. Leia de novo antes de assinar.";
    await muda(
      "INSERT INTO contratos (briefing_id, proposta_id, cliente_id, texto, hash, nome, documento, email, ip, navegador, assinado_em) VALUES (?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP())",
      [b.id, c.proposta.id, cliente.id, c.texto, c.hash, c.dados.nome, c.dados.documento, cliente.email, prova.ip.slice(0, 64), prova.navegador.slice(0, 300)],
    );
    const [p1] = parcelas(c.proposta.valor);
    if (p1) await criarCobranca(b.id, { chave: "parcela1", tipo: "parcela1", descricao: "1ª parcela: início do desenvolvimento", valor: p1, vencimento: maisDias(hoje(), c.dias) });
    await mudarSituacao(b.id, p1 ? "parcela1" : "desenvolvimento", "cliente", "Termo assinado.");
    return null;
  });

/** O cliente aprovou o protótipo: com contrato, nasce a 2ª parcela. false: já tinha sido respondido. */
export const aprovarPrototipo = (briefingId: number, texto: string) =>
  transacao(async () => {
    const contrato = await contratoDe(briefingId);
    const p = contrato && (await propostaAtual(briefingId));
    const p2 = p ? parcelas(p.valor)[1] : null;
    if (!(await mudarSituacao(briefingId, p2 === 0 ? "entrega" : "parcela2", "cliente", texto || "Protótipo aprovado.", "feedback"))) return false;
    if (p2) await criarCobranca(briefingId, { chave: "parcela2", tipo: "parcela2", descricao: "2ª parcela: aprovação da prévia", valor: p2, vencimento: maisDias(hoje(), (await lerContratacao()).diasParcela) });
    return true;
  });

// ───────────── Cobranças ─────────────

type Nova = Pick<Cobranca, "tipo" | "descricao" | "valor" | "vencimento"> & { chave: string };
/** Repetir a mesma chave no mesmo pedido não cria outra. */
async function criarCobranca(briefingId: number, c: Nova) {
  const r = await muda("INSERT INTO cobrancas (briefing_id, chave, tipo, descricao, valor, vencimento, criado_em) VALUES (?,?,?,?,?,?,UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE id = id", [briefingId, c.chave, c.tipo, c.descricao, c.valor, c.vencimento]);
  return r.insertId;
}
/** `codigo` vem da tela aberta: dois cliques no mesmo formulário criam uma cobrança só. */
export const cobrancaAvulsa = (briefingId: number, codigo: string, c: Pick<Cobranca, "descricao" | "valor" | "vencimento">) => criarCobranca(briefingId, { ...c, tipo: "avulsa", chave: `avulsa-${codigo}` });
export const novoCodigo = () => randomBytes(8).toString("hex");

async function buscar(filtro: string, v: (string | number)[]): Promise<Cobranca[]> {
  const l = await linhas(
    `SELECT c.*, b.protocolo, b.empresa FROM cobrancas c JOIN briefings b ON b.id = c.briefing_id WHERE ${filtro}
     ORDER BY c.status = 'aberta' DESC, CASE WHEN c.status = 'aberta' THEN c.vencimento END ASC, c.vencimento DESC, c.id DESC LIMIT 500`,
    v,
  );
  return l.map((c) => {
    const informadoEm = c.informado_em && iso(c.informado_em);
    const multa = c.status === "aberta" ? multaDe({ tipo: c.tipo, valor: c.valor, vencimento: c.vencimento, informadoEm }) : c.multa;
    return {
    id: c.id, briefingId: c.briefing_id, protocolo: c.protocolo, empresa: c.empresa, tipo: c.tipo, descricao: c.descricao, valor: c.valor, multa, vencimento: c.vencimento, status: c.status,
    link: c.link ?? "", informadoEm, pagoEm: c.pago_em && iso(c.pago_em), forma: c.forma ?? "",
    };
  });
}
export const cobrancasDoPedido = (briefingId: number) => buscar("c.briefing_id = ?", [briefingId]);
export const todasCobrancas = () => buscar("1 = 1", []);
/** O cliente não vê as canceladas. */
export const cobrancasDoCliente = (clienteId: number) => buscar("b.cliente_id = ? AND c.status <> 'cancelada'", [clienteId]);
export const cobrancaDoCliente = async (id: number, clienteId: number): Promise<Cobranca | undefined> => (await buscar("c.id = ? AND b.cliente_id = ? AND c.status <> 'cancelada'", [id, clienteId]))[0];

/** O cliente avisa que pagou. Não dá baixa: só pede conferência. */
export const informarPagamento = async (id: number) => (await muda("UPDATE cobrancas SET informado_em = UTC_TIMESTAMP() WHERE id = ? AND status = 'aberta' AND informado_em IS NULL", [id])).affectedRows > 0;

const DEPOIS: Partial<Record<Cobranca["tipo"], [SituacaoId, SituacaoId]>> = { parcela1: ["parcela1", "desenvolvimento"], parcela2: ["parcela2", "entrega"] };
/** Dá baixa e, se for parcela, faz o pedido andar. Repetir não tem efeito. `multa`: true quando a multa de hoje também entrou, ou o valor exato que foi recebido. */
export const confirmarPagamento = (id: number, briefingId: number, forma: string, multa: boolean | number = false) =>
  transacao(async () => {
    const [aberta] = multa === true ? await buscar("c.id = ? AND c.briefing_id = ? AND c.status = 'aberta'", [id, briefingId]) : [];
    const r = await muda("UPDATE cobrancas SET status = 'paga', pago_em = UTC_TIMESTAMP(), forma = ?, multa = ? WHERE id = ? AND briefing_id = ? AND status = 'aberta'", [forma, multa === true ? (aberta?.multa ?? 0) : Number(multa), id, briefingId]);
    if (!r.affectedRows) return false;
    const [c] = await linhas("SELECT tipo FROM cobrancas WHERE id = ?", [id]);
    const passo = DEPOIS[c.tipo as Cobranca["tipo"]];
    if (passo) await mudarSituacao(briefingId, passo[1], "agencia", "Pagamento confirmado.", passo[0]);
    if (c.tipo === "parcela1") await creditarIndicacao(briefingId);
    return true;
  });
/** O cliente avisou, mas o dinheiro não entrou: a cobrança volta a contar como aberta ou atrasada. */
export const naoRecebido = async (id: number, briefingId: number) => (await muda("UPDATE cobrancas SET informado_em = NULL WHERE id = ? AND briefing_id = ? AND status = 'aberta' AND informado_em IS NOT NULL", [id, briefingId])).affectedRows > 0;
/** Desfaz uma baixa errada. A situação do pedido não volta sozinha. */
export const reabrirCobranca = (id: number, briefingId: number) =>
  transacao(async () => {
    if (!(await muda("UPDATE cobrancas SET status = 'aberta', pago_em = NULL, forma = NULL, multa = 0, informado_em = NULL WHERE id = ? AND briefing_id = ? AND status <> 'aberta'", [id, briefingId])).affectedRows) return false;
    // Quitada só com crédito: reabrir devolve o crédito e o valor.
    if ((await linhas("SELECT valor FROM cobrancas WHERE id = ?", [id]))[0].valor === 0) await devolverCredito(id);
    return true;
  });
/** O crédito de indicação usado nela volta para o cliente. */
export const cancelarCobranca = (id: number, briefingId: number) =>
  transacao(async () => {
    if (!(await muda("UPDATE cobrancas SET status = 'cancelada' WHERE id = ? AND briefing_id = ? AND status = 'aberta'", [id, briefingId])).affectedRows) return false;
    await devolverCredito(id);
    return true;
  });
export const ligarPagamento = (id: number, briefingId: number, link: string | null) => muda("UPDATE cobrancas SET link = ? WHERE id = ? AND briefing_id = ? AND status = 'aberta'", [link, id, briefingId]);

/** A mesma conta de multaDe, para somar no banco. Recebe o dia de hoje. */
const MULTA_SQL = `IF(tipo = 'mensalidade' AND COALESCE(DATE(informado_em - INTERVAL 3 HOUR), ?) > vencimento, ROUND(valor * ${MULTA} / 100), 0)`;
/** Totais do financeiro da agência, em centavos, já com a multa. */
export async function resumoFinanceiro() {
  const [r] = await linhas(
    `SELECT COALESCE(SUM(IF(status = 'aberta', valor + ${MULTA_SQL}, 0)), 0) AS receber, COALESCE(SUM(IF(status = 'aberta' AND vencimento < ?, valor + ${MULTA_SQL}, 0)), 0) AS atrasado,
       COALESCE(SUM(IF(status = 'paga' AND DATE_FORMAT(pago_em - INTERVAL 3 HOUR, '%Y-%m') = ?, valor + multa, 0)), 0) AS recebido FROM cobrancas`,
    [hoje(), hoje(), hoje(), hoje().slice(0, 7)],
  );
  return { receber: Number(r.receber), atrasado: Number(r.atrasado), recebido: Number(r.recebido) };
}
/** Lembrete de cada cobrança aberta, já escrito para o WhatsApp do cliente. Sem conta, não há onde pagar. */
export async function lembretes(cobrancas: Cobranca[]): Promise<Record<number, string>> {
  const abertas = cobrancas.filter((c) => c.status === "aberta" && !c.informadoEm);
  if (!abertas.length) return {};
  const ids = [...new Set(abertas.map((c) => c.briefingId))];
  const donos = new Map((await linhas(`SELECT id, nome, empresa, whatsapp FROM briefings WHERE cliente_id IS NOT NULL AND id IN (${ids.map(() => "?").join(",")})`, ids)).map((b) => [b.id as number, b]));
  return Object.fromEntries(
    abertas.flatMap((c) => {
      const b = donos.get(c.briefingId);
      return b ? [[c.id, zapPara(b.whatsapp, zapCobranca({ nome: b.nome, empresa: b.empresa }, c, hoje(), absoluteUrl("/cliente/financeiro")))]] : [];
    }),
  );
}
/** Quantas cobranças o cliente avisou que pagou e ninguém conferiu. */
export const paraConferir = async () => Number((await linhas("SELECT COUNT(*) AS n FROM cobrancas WHERE status = 'aberta' AND informado_em IS NOT NULL"))[0].n);

/** Contrato e cobranças são registro financeiro: com eles, o pedido não pode ser apagado. */
export async function temRegistroFinanceiro(briefingId: number) {
  const [r] = await linhas("SELECT EXISTS (SELECT 1 FROM contratos WHERE briefing_id = ?) OR EXISTS (SELECT 1 FROM cobrancas WHERE briefing_id = ?) AS tem", [briefingId, briefingId]);
  return Boolean(r.tem);
}

/** Quem não cuida do dinheiro só leva o pedido para uma etapa que já foi paga. Devolve o motivo, ou null. */
export async function faltaPagar(briefingId: number, para: SituacaoId): Promise<string | null> {
  if (para === "parcela1" || para === "parcela2") return "Esta situação muda sozinha, com o termo e os pagamentos.";
  const fim = para === "entrega" || para === "concluido";
  if (!fim && !["desenvolvimento", "feedback", "ajustes"].includes(para)) return null;
  const [p, contrato, cobrancas] = await Promise.all([propostaAtual(briefingId), contratoDe(briefingId), cobrancasDoPedido(briefingId)]);
  if (!contrato || !p) return "O cliente ainda não assinou o termo de trabalho.";
  for (const [i, tipo] of (fim ? (["parcela1", "parcela2"] as const) : (["parcela1"] as const)).entries())
    if (parcelas(p.valor)[i] && !cobrancas.some((c) => c.tipo === tipo && c.status === "paga")) return `A ${i + 1}ª parcela ainda não foi confirmada. Fale com o financeiro.`;
  return null;
}

// ───────────── Mensalidades ─────────────

export interface Assinatura {
  valor: number;
  dia: number;
  inicio: string;
  ativa: boolean;
}
export async function assinaturaDe(briefingId: number): Promise<Assinatura | null> {
  const [a] = await linhas("SELECT valor, dia, inicio, ativa FROM assinaturas WHERE briefing_id = ?", [briefingId]);
  return a ? { valor: a.valor, dia: a.dia, inicio: a.inicio, ativa: Boolean(a.ativa) } : null;
}

async function criarMensalidades() {
  for (const a of await linhas("SELECT * FROM assinaturas WHERE ativa = 1"))
    for (const { mes, vencimento } of mesesACobrar(a.inicio, a.dia, hoje())) await criarCobranca(a.briefing_id, { chave: mes, tipo: "mensalidade", descricao: `Mensalidade de ${nomeMes(mes)}`, valor: a.valor, vencimento });
}
let ultima: { em: number; feito: Promise<void> } | undefined;
/** Cria as mensalidades que vencem nos próximos 10 dias (e as que ficaram para trás). No máximo uma vez por hora; uma falha aqui não derruba a tela. */
export function garantirMensalidades(agora = false): Promise<void> {
  if (!agora && ultima && Date.now() - ultima.em < 3600_000) return ultima.feito;
  const feito = criarMensalidades().catch((e) => {
    ultima = undefined;
    console.error("[mensalidades] não criadas:", (e as Error).message);
  });
  ultima = { em: Date.now(), feito };
  return feito;
}
export async function gravarAssinatura(briefingId: number, a: Omit<Assinatura, "ativa">) {
  await muda("INSERT INTO assinaturas (briefing_id, valor, dia, inicio, criado_em) VALUES (?,?,?,?,UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE valor = VALUES(valor), dia = VALUES(dia), inicio = VALUES(inicio), ativa = 1", [briefingId, a.valor, a.dia, a.inicio]);
  await garantirMensalidades(true);
}
/** Projeto concluído no site cuidado: a mensalidade da proposta começa um mês depois, no mesmo dia. null: não se aplica ou já existe. */
export async function iniciarMensalidade(briefingId: number): Promise<Omit<Assinatura, "ativa"> | null> {
  const [contrato, p, atual] = await Promise.all([contratoDe(briefingId), propostaAtual(briefingId), assinaturaDe(briefingId)]);
  if (!contrato || atual || p?.plano !== "gestao" || !p.mensal) return null;
  const a = { valor: p.mensal, dia: Math.min(28, Number(hoje().slice(8))), inicio: proximoMes() };
  await gravarAssinatura(briefingId, a);
  return a;
}
/** Para de criar novas. As que já existem continuam abertas até alguém cancelar. */
export const pararAssinatura = (briefingId: number) => muda("UPDATE assinaturas SET ativa = 0 WHERE briefing_id = ?", [briefingId]);

// ───────────── Recibo ─────────────

/** Só de cobrança paga e com os dados da agência preenchidos em /admin/ajustes. `clienteId` limita ao dono do pedido. null: não existe ou não é dele. */
export async function dadosRecibo(id: number, clienteId?: number): Promise<DadosRecibo | "sem-agencia" | null> {
  const [c] = await linhas(
    `SELECT c.id, c.valor, c.multa, c.descricao, c.pago_em, c.forma, b.protocolo, b.nome AS pedido_nome, cl.nome AS cliente_nome, cl.nome_legal, cl.documento
     FROM cobrancas c JOIN briefings b ON b.id = c.briefing_id LEFT JOIN clientes cl ON cl.id = b.cliente_id
     WHERE c.id = ? AND c.status = 'paga' ${clienteId ? "AND b.cliente_id = ?" : ""}`,
    clienteId ? [id, clienteId] : [id],
  );
  if (!c) return null;
  const a = await lerContratacao();
  if (!a.nome || !a.documento) return "sem-agencia";
  return {
    numero: `${c.protocolo}-${c.id}`,
    valor: c.valor + c.multa,
    descricao: c.descricao,
    protocolo: c.protocolo,
    pagoEm: iso(c.pago_em),
    forma: c.forma ?? "",
    cliente: { nome: c.nome_legal || c.cliente_nome || c.pedido_nome, documento: c.documento ?? "" },
    agencia: { nome: a.nome, documento: a.documento, endereco: a.endereco },
  };
}
