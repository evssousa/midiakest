// Sites ligados ao painel e Mercado Pago (sempre simulado). A parte com banco só roda em banco terminado em "_teste" (ver cliente.test.ts).
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
// @ts-expect-error sem pacote de tipos no projeto
import express from "express";
import { cobrancaAvulsa, cobrancaDoCliente, cobrancasDoPedido, enviarProposta, gravarAssinatura, informarPagamento, iniciarMensalidade, naoRecebido, novoCodigo, reabrirCobranca } from "../app/lib/contratacao.server.ts";
import { criarConta, ligarPedido } from "../app/lib/cliente.server.ts";
import { db, linhas, muda } from "../app/lib/db.server.ts";
import { hoje, maisDias } from "../app/lib/financeiro.ts";
import { assinaturaValida, conferirPagamentos, linkMercadoPago, problemasDePagamento, processarOrder, resolverProblema } from "../app/lib/mercadopago.server.ts";
import { rotina } from "../app/lib/rotina.server.ts";
import { origens } from "../app/lib/origens.server.ts";
import { adicionarExistente, apagarSite, criarSite, deveFicarNoAr, estadoPorChave, eventosDosSites, listarSites, mudarModo, pedidosSemSite, registrarMudancas, siteDoPedido, sitesDoCliente, trocarChave } from "../app/lib/sites.server.ts";
import { apagarBriefing, criarBriefing, pegarBriefing } from "../app/lib/store.server.ts";
import { dbConfigFromEnv, migrate } from "../db/migrate.mjs";
import { painelMidiaKest } from "../modelos/painel-midiakest/painel-midiakest.mjs";

const ouvir = (s: http.Server) => new Promise<string>((ok) => s.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)));
const ate = async (f: () => Promise<boolean>) => {
  for (let i = 0; i < 100; i++) {
    if (await f()) return true;
    await new Promise((r) => setTimeout(r, 20));
  }
  return false;
};

test("quem decide se o site fica no ar", () => {
  assert.deepEqual([deveFicarNoAr("auto", false), deveFicarNoAr("auto", true), deveFicarNoAr("ligado", true), deveFicarNoAr("desligado", false)], [true, false, true, false]);
});

test("o site do cliente obedece ao painel e não cai junto com ele", async () => {
  let resposta: { status: number; corpo: string } = { status: 200, corpo: '{"ligado":true}' };
  let autorizacao = "";
  let pergunta = "";
  const painel = http.createServer((q, r) => {
    autorizacao = q.headers.authorization ?? "";
    pergunta = q.url ?? "";
    r.writeHead(resposta.status, { "content-type": "application/json" }).end(resposta.corpo);
  });
  const url = await ouvir(painel);
  const app = express();
  // Os tipos vêm dos valores padrão do JavaScript.
  app.use((painelMidiaKest as (o: object) => unknown)({ url, chave: "mk_teste", livres: ["/api/pagamentos/"], cada: 20, pecas: "base@0.3.0,mapa@1.0.0*" }));
  app.use((q: { path: string }, r: { send(t: string): void }) => r.send(`site ${q.path}`));
  const site = http.createServer(app);
  const u = await ouvir(site);
  const st = async (p = "/") => (await fetch(u + p)).status;
  try {
    assert.equal(await st(), 200);
    assert.equal(autorizacao, "Bearer mk_teste");
    assert.equal(new URL(pergunta, url).searchParams.get("pecas"), "base@0.3.0,mapa@1.0.0*");
    resposta = { status: 200, corpo: '{"ligado":false}' };
    assert.ok(await ate(async () => (await st()) === 503));
    const fora = await fetch(`${u}/produtos?x=1`);
    assert.equal(fora.headers.get("cache-control"), "no-store");
    const texto = await fora.text();
    assert.match(texto, /Site indisponível no momento/);
    assert.ok(!/pagamento|mensalidade|atras|Mídia Kest/i.test(texto));
    assert.deepEqual([await st("/robots.txt"), await st("/api/pagamentos/aviso"), await st("/api/outro")], [200, 200, 503]);
    // Painel com erro ou resposta estranha: fica como estava.
    for (const r of [{ status: 500, corpo: "" }, { status: 401, corpo: "{}" }, { status: 200, corpo: '{"ligado":"sim"}' }, { status: 200, corpo: "<html>" }]) {
      resposta = r;
      await new Promise((ok) => setTimeout(ok, 60));
      assert.equal(await st(), 503);
    }
    resposta = { status: 200, corpo: '{"ligado":true}' };
    assert.ok(await ate(async () => (await st()) === 200));
    painel.closeAllConnections();
    painel.close();
    await new Promise((ok) => setTimeout(ok, 80));
    assert.equal(await st(), 200);
  } finally {
    painel.close();
    site.closeAllConnections();
    site.close();
  }
});

test("assinatura do aviso do Mercado Pago", () => {
  const req = (v1: string) => new Request("http://x", { headers: { "x-signature": `ts=123,v1=${v1}`, "x-request-id": "r1" } });
  assert.equal(assinaturaValida(req("x"), "ORD1"), null);
  process.env.MERCADO_PAGO_WEBHOOK_SECRET = "segredo";
  const certa = createHmac("sha256", "segredo").update("id:ord1;request-id:r1;ts:123;").digest("hex");
  assert.deepEqual([assinaturaValida(req(certa), "ORD1"), assinaturaValida(req(certa), "ORD2"), assinaturaValida(req("x"), "ORD1"), assinaturaValida(new Request("http://x"), "ORD1")], [true, false, false, false]);
  delete process.env.MERCADO_PAGO_WEBHOOK_SECRET;
});

// ───────────── Com banco ─────────────

const temBanco = process.env.DB_NAME?.endsWith("_teste") && process.env.SESSION_SECRET;
const comBanco = { skip: temBanco ? false : "sem banco de teste" };

/** Mercado Pago simulado: guarda as orders e deixa o teste mudar o estado delas. */
type Falsa = Record<string, unknown> & { id: string; status: string; external_reference: string; total_amount: string };
const orders = new Map<string, Falsa>();
let quebrado = false;
const mercado = http.createServer((q, r) => {
  let t = "";
  q.on("data", (d) => (t += d));
  q.on("end", () => {
    const manda = (s: number, o: unknown) => r.writeHead(s, { "content-type": "application/json" }).end(JSON.stringify(o));
    if (quebrado) return manda(500, { message: "fora" });
    const [, , , id, cancelar] = q.url!.split("/");
    if (q.method === "POST" && !id) {
      const o = { ...JSON.parse(t), id: `ORD${orders.size + 1}T`, status: "created" } as Falsa;
      orders.set(o.id, o);
      return manda(201, { ...o, checkout_url: `https://mp.exemplo/${o.id}` });
    }
    const o = orders.get(id);
    if (!o) return manda(404, { message: "não existe" });
    if (cancelar) {
      if (o.status !== "created") return manda(409, { message: "não dá" });
      o.status = "canceled";
    }
    manda(200, o);
  });
});
const paga = (id: string, mais: object = {}) => Object.assign(orders.get(id)!, { status: "processed", status_detail: "accredited", currency: "BRL", total_paid_amount: orders.get(id)!.total_amount, transactions: { payments: [{ payment_method: { id: "pix", type: "bank_transfer" } }] } }, mais);

if (temBanco) {
  before(async () => {
    await migrate(dbConfigFromEnv()!, () => {});
    process.env.MERCADO_PAGO_URL = await ouvir(mercado);
    process.env.MERCADO_PAGO_ACCESS_TOKEN = "token-falso";
  });
  after(async () => {
    mercado.closeAllConnections();
    mercado.close();
    await db().end();
  });
}
let n = 0;
async function pedido() {
  const email = `eco${Date.now()}${n++}@x.com`;
  const b = await criarBriefing({ tipo: "loja", plano: "gestao", nome: "Ana", empresa: "Loja", whatsapp: "85", email }, {}, null);
  const c = await criarConta({ nome: "Ana", email, whatsapp: "", senha: "12345678" });
  assert.ok("id" in c);
  await ligarPedido(b.id, c.id);
  return { b, cli: { id: c.id, email } };
}
/** Mensalidade aberta que venceu há `dias`. */
async function comMensalidade(dias: number) {
  const p = await pedido();
  await gravarAssinatura(p.b.id, { valor: 12_000, dia: Math.min(28, Number(hoje().slice(8))), inicio: hoje().slice(0, 7) });
  await muda("UPDATE cobrancas SET vencimento = ? WHERE briefing_id = ?", [maisDias(hoje(), -dias), p.b.id]);
  const cob = async () => (await cobrancasDoPedido(p.b.id)).find((c) => c.tipo === "mensalidade")!;
  return { ...p, cob };
}

test("a mensalidade tira do ar depois de 5 dias e o pagamento coloca de volta", comBanco, async () => {
  const { b, cob } = await comMensalidade(5);
  assert.ok((await pedidosSemSite()).some((p) => p.id === b.id));
  const s = (await criarSite({ briefingId: b.id, nome: "Loja", endereco: "" }))!;
  assert.equal(await criarSite({ briefingId: b.id, nome: "Outra", endereco: "" }), null);
  assert.ok(!(await pedidosSemSite()).some((p) => p.id === b.id));
  assert.ok(!JSON.stringify(await linhas("SELECT * FROM sites")).includes(s.chave));
  for (const ruim of ["", "mk_x", `${s.chave.slice(0, -1)}${s.chave.endsWith("A") ? "B" : "A"}`]) assert.equal(await estadoPorChave(ruim), null);

  assert.deepEqual(await estadoPorChave(s.chave), { ligado: true });
  assert.equal((await siteDoPedido(b.id))!.conectado, true);
  // As versões ficam só com a agência; texto estranho ou site que não informa não apaga o que já se sabe.
  for (const p of ["base@0.3.0", "<script>", ""]) await estadoPorChave(s.chave, 0, p);
  assert.equal((await listarSites()).find((x) => x.id === s.id)!.pecas, "base@0.3.0");
  assert.ok(!("pecas" in (await siteDoPedido(b.id))!));
  await muda("UPDATE cobrancas SET vencimento = ? WHERE briefing_id = ?", [maisDias(hoje(), -6), b.id]);
  assert.deepEqual(await estadoPorChave(s.chave), { ligado: false });

  // "Já paguei" segura; "Não recebi" volta a contar.
  const c = await cob();
  await informarPagamento(c.id);
  assert.deepEqual(await estadoPorChave(s.chave), { ligado: true });
  assert.equal(await naoRecebido(c.id, b.id), true);
  assert.equal(await naoRecebido(c.id, b.id), false);

  // O histórico anota cada mudança uma vez, mesmo com chamadas juntas.
  await Promise.all([registrarMudancas(), registrarMudancas(), registrarMudancas()]);
  const historico = async () => (await eventosDosSites()).filter((e) => e.siteId === s.id).map((e) => e.texto);
  assert.equal((await historico()).filter((t) => t.startsWith("O site saiu")).length, 1);

  // A agência manda mais, nos dois sentidos.
  await mudarModo(s.id, "ligado", "cliente avisou");
  assert.deepEqual(await estadoPorChave(s.chave), { ligado: true });
  await mudarModo(s.id, "auto", "");
  assert.deepEqual(await estadoPorChave(s.chave), { ligado: false });

  const r = await linkMercadoPago(await cob(), "a@x.com");
  assert.ok("link" in r);
  const ordem = r.link.split("/").at(-1)!;
  paga(ordem);
  assert.equal(await processarOrder(ordem), "pago");
  assert.deepEqual(await estadoPorChave(s.chave), { ligado: true });
  assert.equal((await historico())[0], "O site voltou ao ar.");
  await mudarModo(s.id, "desligado", "");
  assert.deepEqual(await estadoPorChave(s.chave), { ligado: false });

  const nova = (await trocarChave(s.id))!;
  assert.deepEqual([await estadoPorChave(s.chave), await estadoPorChave(nova)], [null, { ligado: false }]);
  await apagarSite(s.id);
  assert.equal(await estadoPorChave(nova), null);
});

test("Mercado Pago: valor com multa, baixa única e troca do endereço quando o valor muda", comBanco, async () => {
  const { b, cli, cob } = await comMensalidade(0);
  const a = await linkMercadoPago(await cob(), cli.email);
  const a2 = await linkMercadoPago(await cob(), cli.email);
  assert.ok("link" in a && "link" in a2 && a.link === a2.link);
  const velha = a.link.split("/").at(-1)!;
  assert.equal(orders.get(velha)!.total_amount, "120.00");

  await muda("UPDATE cobrancas SET vencimento = ? WHERE briefing_id = ?", [maisDias(hoje(), -1), b.id]);
  const n2 = await linkMercadoPago(await cob(), cli.email);
  assert.ok("link" in n2 && n2.link !== a.link);
  const nova = n2.link.split("/").at(-1)!;
  assert.equal(orders.get(nova)!.total_amount, "122.40");
  assert.equal(orders.get(velha)!.status, "canceled");

  // Ainda não pagou; depois, o mesmo aviso várias vezes ao mesmo tempo.
  assert.equal(await processarOrder(nova), "created");
  assert.equal((await cob()).status, "aberta");
  paga(nova);
  const r = await Promise.all([processarOrder(nova), processarOrder(nova), processarOrder(nova)]);
  assert.deepEqual(r.sort(), ["pago", "repetido", "repetido"]);
  const c = await cob();
  assert.deepEqual([c.status, c.multa, c.forma], ["paga", 240, "Pix"]);
  assert.ok("erro" in (await linkMercadoPago({ ...c, multa: 1 }, cli.email)));

  // Pagou também o endereço antigo: ninguém dá baixa de novo, a agência é avisada.
  paga(velha);
  assert.equal(await processarOrder(velha), "sobrou");
  orders.get(nova)!.status = "refunded";
  assert.equal(await processarOrder(nova), "estornado");
  assert.equal(await processarOrder(nova), "estornado");
  const p = (await problemasDePagamento()).slice(0, 2);
  assert.ok(p.some((x) => /já estava paga/.test(x.texto)) && p.some((x) => /devolvido/.test(x.texto)));
  for (const x of p) await resolverProblema(x.id);
  assert.ok(!(await problemasDePagamento()).some((x) => p.some((y) => y.id === x.id)));
});

test("Mercado Pago: valor menor, order de outro site, erro e aviso perdido", comBanco, async () => {
  const { b, cli } = await pedido();
  await cobrancaAvulsa(b.id, novoCodigo(), { descricao: "Página extra", valor: 15_000, vencimento: hoje() });
  const cob = async () => (await cobrancaDoCliente((await cobrancasDoPedido(b.id))[0].id, cli.id))!;
  quebrado = true;
  assert.ok("erro" in (await linkMercadoPago(await cob(), cli.email)));
  assert.equal((await linhas("SELECT COUNT(*) AS n FROM pagamentos_mp WHERE cobranca_id = ?", [(await cob()).id]))[0].n, 0);
  await assert.rejects(processarOrder("ORD1T"));
  quebrado = false;

  const r = await linkMercadoPago(await cob(), cli.email);
  assert.ok("link" in r);
  const id = r.link.split("/").at(-1)!;
  paga(id, { total_paid_amount: "1.00" });
  assert.equal(await processarOrder(id), "valor diferente");
  assert.equal((await cob()).status, "aberta");

  const o = orders.get(id)!;
  orders.set("OUTRO1", { ...o, id: "OUTRO1", external_reference: "rsp-1" });
  orders.set("OUTRO2", { ...o, id: "OUTRO2" });
  assert.deepEqual([await processarOrder("OUTRO1"), await processarOrder("OUTRO2"), await processarOrder("NADA"), await processarOrder("../x")], ["não é deste site", "tentativa não encontrada", "order não encontrada", "id inválido"]);

  // O aviso não chegou: a rotina encontra.
  paga(id, { transactions: { payments: [{ payment_method: { id: "visa", type: "credit_card" } }] } });
  await rotina();
  assert.deepEqual([(await cob()).status, (await cob()).forma], ["paga", "Cartão"]);
  await reabrirCobranca((await cob()).id, b.id);
  await conferirPagamentos((await cob()).id);
  assert.equal((await cob()).status, "aberta");
});

test("projeto concluído liga a mensalidade da proposta uma vez", comBanco, async () => {
  const { b, cli } = await pedido();
  await enviarProposta(b.id, { plano: "gestao", escopo: "Loja", prazo: "30 dias", valor: 1000, mensal: 9_900, validade: maisDias(hoje(), 5) });
  assert.equal(await iniciarMensalidade(b.id), null); // sem termo assinado
  const [p] = await linhas("SELECT id FROM propostas WHERE briefing_id = ?", [b.id]);
  await muda("INSERT INTO contratos (briefing_id, proposta_id, cliente_id, texto, hash, nome, documento, email, ip, navegador, assinado_em) VALUES (?,?,?,'t',REPEAT('a',64),'Ana','1','a','1','n',UTC_TIMESTAMP())", [b.id, p.id, cli.id]);
  const a = (await iniciarMensalidade(b.id))!;
  assert.equal(a.valor, 9_900);
  const primeira = `${a.inicio}-${String(a.dia).padStart(2, "0")}`;
  assert.ok(primeira >= maisDias(hoje(), 25) && primeira <= maisDias(hoje(), 31), primeira);
  assert.equal(await iniciarMensalidade(b.id), null);
});

test("site que já existia entra na conta do cliente, com ou sem mensalidade", comBanco, async () => {
  const { cli } = await pedido();
  const total = async () => (await origens(0)).reduce((n, o) => n + o.pedidos, 0);
  const antes = await total();
  const s = (await adicionarExistente({ clienteId: cli.id, nome: "Antigo", endereco: "https://antigo.test/", tipo: "portal", mensal: null }))!;
  assert.deepEqual([(await pegarBriefing(s.briefingId))!.status, (await cobrancasDoPedido(s.briefingId)).length], ["concluido", 0]);
  assert.deepEqual((await sitesDoCliente(cli.id)).map((x) => [x.nome, x.ligado]), [["Antigo", true]]);
  assert.equal(await total(), antes); // não é um pedido que veio de anúncio
  await mudarModo(s.id, "desligado", "");
  assert.deepEqual(await estadoPorChave(s.chave), { ligado: false });
  await mudarModo(s.id, "auto", "");
  assert.deepEqual(await estadoPorChave(s.chave), { ligado: true });

  const pago = (await adicionarExistente({ clienteId: cli.id, nome: "Com mensalidade", endereco: "", tipo: "", mensal: { valor: 9_900, dia: 10 } }))!;
  const [a] = await linhas("SELECT valor, dia, inicio FROM assinaturas WHERE briefing_id = ?", [pago.briefingId]);
  assert.deepEqual([a.valor, a.dia], [9_900, 10]);
  assert.ok(a.inicio > hoje().slice(0, 7));
  assert.equal(await adicionarExistente({ clienteId: 999_999_999, nome: "X", endereco: "", tipo: "", mensal: null }), null);
  await Promise.all([s.id, pago.id].map(apagarSite));
});

test("apagar o pedido não apaga o site, e a migração pode rodar duas vezes", comBanco, async () => {
  const { b } = await pedido();
  const s = (await criarSite({ briefingId: b.id, nome: "Some", endereco: "" }))!;
  await apagarBriefing(b.id);
  assert.deepEqual(await estadoPorChave(s.chave), { ligado: true });
  await apagarSite(s.id);
  await muda("DELETE FROM schema_migrations WHERE version LIKE '007%'");
  assert.deepEqual(await migrate(dbConfigFromEnv()!, () => {}), ["007_ecossistema"]);
});
