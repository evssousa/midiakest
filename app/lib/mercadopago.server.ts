// Mercado Pago, Checkout Pro pela API de Orders (o mesmo caminho do respawnou e do animeprofile), sem SDK.
// A segurança é sempre CONSULTAR a order na API: o corpo do aviso nunca dá baixa em nada.
// A mesma conta recebe dos outros sites: cada order daqui leva o prefixo "mkt-" e o número da tentativa (tabela pagamentos_mp).
import { createHmac, timingSafeEqual } from "node:crypto";
import { confirmarPagamento } from "./contratacao.server.ts";
import { iso, linhas, muda, transacao } from "./db.server.ts";
import { avisarAgencia, avisarCliente } from "./email.server.ts";
import { avisarExtraPago } from "./extras.server.ts";
import type { Cobranca } from "./financeiro.ts";
import { reais } from "./precos.ts";
import { registrarMudancas } from "./sites.server.ts";
import { absoluteUrl } from "./site.ts";

const token = () => process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() || "";
/** Sem o token, o site volta ao Pix com conferência manual. */
export const mpLigado = () => Boolean(token());
const DIAS_LINK = 3;

interface Order {
  id: string;
  status: string; // created | processing | action_required | processed | refunded | canceled | expired | failed
  status_detail?: string;
  external_reference?: string | null;
  total_amount?: string;
  total_paid_amount?: string;
  currency?: string;
  checkout_url?: string;
  transactions?: { payments?: { payment_method?: { id?: string; type?: string } }[]; chargebacks?: { id: string }[] };
}

async function mp(caminho: string, init: RequestInit = {}): Promise<{ ok: true; data: Order } | { ok: false; status: number; erro: string }> {
  try {
    // MERCADO_PAGO_URL só existe para os testes apontarem para um servidor simulado.
    const r = await fetch(`${process.env.MERCADO_PAGO_URL || "https://api.mercadopago.com"}/v1/orders${caminho}`, {
      ...init,
      headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...(init.headers as Record<string, string>) },
      signal: AbortSignal.timeout(20_000),
    });
    const d = (await r.json().catch(() => null)) as (Order & { message?: string; errors?: { code?: string; message?: string }[] }) | null;
    if (r.ok && d) return { ok: true, data: d };
    return { ok: false, status: r.status, erro: `resposta ${r.status} ${d?.errors?.map((e) => e.message || e.code).join("; ") || d?.message || ""}`.trim() };
  } catch (e) {
    return { ok: false, status: 0, erro: (e as Error).message };
  }
}
const dinheiro = (centavos: number) => (centavos / 100).toFixed(2);
const centavos = (v: string | undefined) => Math.round(Number(v ?? 0) * 100);

/** Endereço do Mercado Pago para pagar esta cobrança. Reaproveita o que ainda vale; se o valor mudou (multa), troca. */
export async function linkMercadoPago(c: Cobranca, email: string): Promise<{ link: string } | { erro: string }> {
  const valor = c.valor + c.multa;
  const abertos = await linhas("SELECT *, expira_em > UTC_TIMESTAMP() + INTERVAL 1 HOUR AS vale FROM pagamentos_mp WHERE cobranca_id = ? AND status = 'aberto' AND order_id IS NOT NULL ORDER BY id DESC", [c.id]);
  const atual = abertos.find((p) => p.vale && p.valor === valor);
  if (atual) return { link: atual.link };
  for (const p of abertos) {
    // Um endereço só por vez: evita pagar duas vezes. Se não der para cancelar, a conferência continua olhando o antigo.
    const r = await mp(`/${encodeURIComponent(p.order_id)}/cancel`, { method: "POST", headers: { "X-Idempotency-Key": `cancela-${p.order_id}` } });
    if (r.ok) await muda("UPDATE pagamentos_mp SET status = 'encerrado' WHERE id = ? AND status = 'aberto'", [p.id]);
    else await processarOrder(p.order_id).catch(() => "");
  }
  // O antigo pode ter sido pago nesse meio-tempo.
  if ((await linhas("SELECT status FROM cobrancas WHERE id = ?", [c.id]))[0]?.status !== "aberta") return { erro: "Esta cobrança não está mais aberta. Atualize a página." };

  const { insertId } = await muda("INSERT INTO pagamentos_mp (cobranca_id, valor, expira_em, criado_em) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL ? DAY, UTC_TIMESTAMP())", [c.id, valor, DIAS_LINK]);
  const ref = `mkt-${insertId}`;
  const volta = absoluteUrl(`/cliente/financeiro/${c.id}?volta=1`);
  const r = await mp("", {
    method: "POST",
    headers: { "X-Idempotency-Key": `${ref}-${Date.now()}` },
    body: JSON.stringify({
      type: "online",
      processing_mode: "manual",
      total_amount: dinheiro(valor),
      external_reference: ref,
      expiration_time: `P${DIAS_LINK}D`,
      description: "Mídia Kest",
      payer: { email },
      items: [{ external_code: ref, title: `Mídia Kest: ${c.descricao}`.slice(0, 120), description: `Pedido ${c.protocolo}`, category_id: "services", quantity: 1, unit_price: dinheiro(valor) }],
      config: {
        statement_descriptor: "MIDIAKEST",
        online: { success_url: volta, failure_url: volta, pending_url: volta, auto_return: "approved" },
        payment_method: { max_installments: 1 },
      },
    }),
  });
  if (!r.ok || !r.data.checkout_url?.startsWith("https://")) {
    await muda("DELETE FROM pagamentos_mp WHERE id = ?", [insertId]);
    console.error("[mercadopago] cobrança não criada:", r.ok ? "sem checkout_url" : r.erro);
    return { erro: "O Mercado Pago não respondeu agora. Tente de novo em alguns minutos." };
  }
  await muda("UPDATE pagamentos_mp SET order_id = ?, link = ? WHERE id = ?", [r.data.id, r.data.checkout_url, insertId]);
  return { link: r.data.checkout_url };
}

const FORMA: Record<string, string> = { bank_transfer: "Pix", pix: "Pix", credit_card: "Cartão", debit_card: "Cartão", ticket: "Boleto", account_money: "Saldo Mercado Pago" };
async function problema(id: number, texto: string) {
  await muda("UPDATE pagamentos_mp SET problema = ? WHERE id = ?", [texto.slice(0, 400), id]);
  void avisarAgencia("Pagamento precisa de atenção", texto, "/admin/financeiro", "financeiro");
}

/** Aviso, volta do cliente e conferência periódica passam por aqui. Repetir não dá baixa duas vezes. */
export async function processarOrder(orderId: string): Promise<string> {
  if (!/^[\w-]{1,64}$/.test(orderId)) return "id inválido";
  if (!mpLigado()) return "desligado";
  const r = await mp(`/${encodeURIComponent(orderId)}`);
  if (!r.ok) {
    if ([400, 404].includes(r.status)) return "order não encontrada";
    throw new Error(`Mercado Pago: ${r.erro}`);
  }
  const o = r.data;
  const id = Number(/^mkt-(\d{1,10})$/.exec(o.external_reference ?? "")?.[1] ?? 0);
  if (!id) return "não é deste site";
  const [p] = await linhas(
    `SELECT p.*, c.briefing_id, c.valor AS base, c.descricao, b.protocolo, b.empresa, b.email, b.cliente_id FROM pagamentos_mp p JOIN cobrancas c ON c.id = p.cobranca_id
     JOIN briefings b ON b.id = c.briefing_id WHERE p.id = ? AND p.order_id = ?`,
    [id, o.id],
  );
  if (!p) return "tentativa não encontrada";
  const nome = `${p.empresa}, "${p.descricao}"`;

  if (o.status === "refunded" || o.transactions?.chargebacks?.length) {
    if ((await muda("UPDATE pagamentos_mp SET status = 'estornado' WHERE id = ? AND status <> 'estornado'", [id])).affectedRows) await problema(id, `${nome}: o pagamento de ${reais(p.valor)} foi devolvido ou contestado. Reabra a cobrança se ela ainda for devida.`);
    return "estornado";
  }
  if (o.status !== "processed" || !["accredited", "partially_refunded"].includes(o.status_detail ?? "accredited")) {
    if (["canceled", "expired"].includes(o.status)) await muda("UPDATE pagamentos_mp SET status = 'encerrado' WHERE id = ? AND status = 'aberto'", [id]);
    return o.status;
  }
  const pago = centavos(o.total_paid_amount ?? o.total_amount);
  if ((o.currency && o.currency !== "BRL") || !(pago >= p.valor)) {
    if (!p.problema) await problema(id, `${nome}: entrou ${reais(pago)}, mas a cobrança é de ${reais(p.valor)}. Confira no Mercado Pago.`);
    return "valor diferente";
  }
  const meio = o.transactions?.payments?.[0]?.payment_method;
  const forma = FORMA[meio?.type ?? ""] ?? FORMA[meio?.id ?? ""] ?? "Mercado Pago";
  const r2 = await transacao(async () => {
    if (!(await muda("UPDATE pagamentos_mp SET status = 'pago' WHERE id = ? AND status IN ('aberto', 'encerrado')", [id])).affectedRows) return "repetido";
    return (await confirmarPagamento(p.cobranca_id, p.briefing_id, forma, Math.max(0, p.valor - p.base))) ? "pago" : "sobrou";
  });
  if (r2 === "sobrou") await problema(id, `${nome}: chegou um pagamento de ${reais(pago)}, mas a cobrança já estava paga ou cancelada. Devolva pelo Mercado Pago (${o.id}).`);
  if (r2 === "pago") {
    void avisarCliente({ email: p.email, clienteId: p.cliente_id }, `Pagamento confirmado: ${p.protocolo}`, "Recebemos o seu pagamento. Obrigado!", `/cliente/pedido/${p.protocolo}`);
    void avisarAgencia(`Pagamento recebido: ${p.protocolo}`, `${nome}: ${reais(pago)}.`, `/admin/briefing/${p.briefing_id}/contratacao`, "financeiro");
    await avisarExtraPago(p.cobranca_id);
    await registrarMudancas();
  }
  return r2;
}

/** Confere no Mercado Pago as tentativas abertas: cobre um aviso que não chegou. */
export async function conferirPagamentos(cobrancaId?: number) {
  if (!mpLigado()) return;
  const l = await linhas(
    `SELECT order_id FROM pagamentos_mp WHERE status = 'aberto' AND order_id IS NOT NULL AND expira_em > UTC_TIMESTAMP() - INTERVAL 1 DAY ${cobrancaId ? "AND cobranca_id = ?" : ""} ORDER BY id DESC LIMIT 100`,
    cobrancaId ? [cobrancaId] : [],
  );
  for (const p of l) await processarOrder(p.order_id).catch((e) => console.error("[mercadopago] conferência:", (e as Error).message));
}

export async function problemasDePagamento() {
  return (await linhas("SELECT id, problema, criado_em FROM pagamentos_mp WHERE problema <> '' ORDER BY id DESC LIMIT 50")).map((p) => ({ id: p.id as number, texto: p.problema as string, criadoEm: iso(p.criado_em) }));
}
export const resolverProblema = (id: number) => muda("UPDATE pagamentos_mp SET problema = '' WHERE id = ?", [id]);

/** Assinatura do aviso (x-signature "ts=...,v1=..."). null: sem segredo configurado, não dá para conferir. */
export function assinaturaValida(request: Request, dataId: string): boolean | null {
  const segredo = process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  if (!segredo) return null;
  const partes = Object.fromEntries((request.headers.get("x-signature") ?? "").split(",").map((p) => p.trim().split("=", 2)));
  if (!partes.ts || !partes.v1) return false;
  const pedido = request.headers.get("x-request-id");
  const texto = `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};${pedido ? `request-id:${pedido};` : ""}ts:${partes.ts};`;
  const a = Buffer.from(createHmac("sha256", segredo).update(texto).digest("hex"));
  const b = Buffer.from(partes.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
