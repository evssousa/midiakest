// Indicação: cada cliente tem um endereço próprio. Quem indica ganha crédito quando a pessoa indicada paga a primeira parcela.
// Os dois valores são porcentagens do valor cheio do desenvolvimento, com um teto em reais. Decisão do dono, em /admin/extras.
// Com as duas porcentagens em zero, nada aparece para o cliente.
import { randomInt } from "node:crypto";
import { lerConfig, linhas, muda, transacao } from "./db.server.ts";
import { reais } from "./precos.ts";

export interface Indicacao {
  ativo: boolean;
  /** Para quem indica, em % do valor cheio do desenvolvimento. */
  creditoPct: number;
  /** Para quem chega indicado, em %. Sai sozinho do valor da proposta. */
  descontoPct: number;
  /** Limite de cada um, em centavos. 0: sem limite. */
  teto: number;
}
export async function lerIndicacao(): Promise<Indicacao> {
  const c = { ativo: false, creditoPct: 0, descontoPct: 0, teto: 0, ...(await lerConfig<Partial<Indicacao>>("indicacao")) };
  return { ...c, ativo: c.ativo && (c.creditoPct > 0 || c.descontoPct > 0) };
}
/** A parte de um valor, arredondada para baixo e limitada pelo teto. */
export const parte = (valor: number, pct: number, teto: number) => Math.min(Math.floor((valor * pct) / 100), teto || Infinity);
/** Como aparece para o cliente: porcento(10, 30000, " de desconto") dá "10% de desconto, até R$ 300". */
export const porcento = (pct: number, teto: number, meio = "") => `${pct.toLocaleString("pt-BR")}%${meio}${teto ? `, até ${reais(teto)}` : ""}`;
/** Desconto da proposta de um pedido que veio por indicação, sobre o valor cheio. 0 se a indicação estiver desligada. */
export async function descontoDe(briefingId: number, cheio: number): Promise<number> {
  const [b] = await linhas("SELECT indicado_por, cliente_id FROM briefings WHERE id = ?", [briefingId]);
  if (!b?.indicado_por || b.indicado_por === b.cliente_id) return 0;
  const i = await lerIndicacao();
  return i.ativo ? parte(cheio, i.descontoPct, i.teto) : 0;
}

const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export async function codigoDo(clienteId: number): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const [c] = await linhas("SELECT codigo FROM clientes WHERE id = ?", [clienteId]);
    if (c?.codigo) return c.codigo;
    const novo = Array.from({ length: 8 }, () => ALFA[randomInt(ALFA.length)]).join("");
    await muda("UPDATE clientes SET codigo = ? WHERE id = ? AND codigo IS NULL", [novo, clienteId]).catch((e) => {
      if (e.code !== "ER_DUP_ENTRY") throw e;
    });
  }
  throw new Error("código de indicação não criado");
}
/** Quem indicou, ou null. A própria pessoa não conta, nem com outra conta no mesmo e-mail. */
export async function quemIndicou(codigo: string | undefined, clienteId: number | null, email: string): Promise<number | null> {
  if (!codigo || !/^[A-Z2-9]{8}$/.test(codigo) || !(await lerIndicacao()).ativo) return null;
  const [c] = await linhas("SELECT id, email FROM clientes WHERE codigo = ?", [codigo]);
  return !c || c.id === clienteId || c.email === email.trim().toLowerCase() ? null : c.id;
}

/** Chamado quando a 1ª parcela é paga. A coluna indicado_id é única: cada indicação vale uma vez. */
export async function creditarIndicacao(briefingId: number) {
  const { ativo, creditoPct, teto } = await lerIndicacao();
  if (!ativo || !creditoPct) return;
  const [b] = await linhas("SELECT empresa, indicado_por, cliente_id FROM briefings WHERE id = ?", [briefingId]);
  if (!b?.indicado_por || b.indicado_por === b.cliente_id) return;
  // A proposta que foi assinada, pelo valor cheio (antes do desconto do indicado).
  const [p] = await linhas("SELECT p.valor + p.desconto AS cheio FROM contratos k JOIN propostas p ON p.id = k.proposta_id WHERE k.briefing_id = ? ORDER BY k.id DESC LIMIT 1", [briefingId]);
  const credito = p ? parte(Number(p.cheio), creditoPct, teto) : 0;
  if (!credito) return;
  await muda("INSERT IGNORE INTO creditos (cliente_id, valor, motivo, indicado_id, criado_em) VALUES (?,?,?,?,UTC_TIMESTAMP())", [b.indicado_por, credito, "Indicação que virou projeto", briefingId]);
}

export const saldoDo = async (clienteId: number) => Number((await linhas("SELECT COALESCE(SUM(valor), 0) AS n FROM creditos WHERE cliente_id = ?", [clienteId]))[0].n);

/** Abate o crédito do cliente em uma cobrança aberta. Devolve quanto abateu e se quitou, ou o motivo de não dar. */
export const usarCredito = (cobrancaId: number, briefingId: number): Promise<{ abatido: number; quitou: boolean } | { erro: string }> =>
  transacao(async () => {
    const [b] = await linhas("SELECT cliente_id FROM briefings WHERE id = ?", [briefingId]);
    if (!b?.cliente_id) return { erro: "Este pedido não tem conta de cliente." };
    // Trava o cliente: dois usos ao mesmo tempo não gastam o mesmo crédito.
    await linhas("SELECT id FROM clientes WHERE id = ? FOR UPDATE", [b.cliente_id]);
    const [c] = await linhas("SELECT * FROM cobrancas WHERE id = ? AND briefing_id = ? AND status = 'aberta' FOR UPDATE", [cobrancaId, briefingId]);
    if (!c) return { erro: "Esta cobrança já mudou. Atualize a página." };
    if (c.informado_em) return { erro: "O cliente avisou que já pagou esta cobrança. Confira antes." };
    if ((await linhas("SELECT 1 FROM pagamentos_mp WHERE cobranca_id = ? AND status = 'aberto' AND expira_em > UTC_TIMESTAMP() LIMIT 1", [cobrancaId])).length) return { erro: "O cliente abriu o pagamento pelo Mercado Pago com o valor cheio. Use o crédito em outra cobrança." };
    const abatido = Math.min(await saldoDo(b.cliente_id), c.valor);
    if (abatido <= 0) return { erro: "Este cliente não tem crédito." };
    await muda("INSERT INTO creditos (cliente_id, valor, motivo, cobranca_id, criado_em) VALUES (?,?,?,?,UTC_TIMESTAMP())", [b.cliente_id, -abatido, `Usado em: ${c.descricao}`.slice(0, 200), cobrancaId]);
    await muda("UPDATE cobrancas SET valor = valor - ?, descricao = LEFT(CONCAT(descricao, ?), 160) WHERE id = ?", [abatido, ` (com ${reais(abatido)} de crédito)`, cobrancaId]);
    return { abatido, quitou: abatido === c.valor };
  });
export async function devolverCredito(cobrancaId: number) {
  const [r] = await linhas("SELECT cliente_id, SUM(valor) AS n FROM creditos WHERE cobranca_id = ? GROUP BY cliente_id", [cobrancaId]);
  const gasto = -Number(r?.n ?? 0);
  if (gasto <= 0) return;
  await muda("INSERT INTO creditos (cliente_id, valor, motivo, cobranca_id, criado_em) VALUES (?,?,'Devolvido: a cobrança foi cancelada',?,UTC_TIMESTAMP())", [r.cliente_id, gasto, cobrancaId]);
  await muda("UPDATE cobrancas SET valor = valor + ? WHERE id = ?", [gasto, cobrancaId]);
}
