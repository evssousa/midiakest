// Proposta, contrato e pagamento. A parte com banco só roda em banco terminado em "_teste" (ver cliente.test.ts).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { CONTRATACAO_VAZIA, montarContrato, pendenciasContrato, type Contratacao } from "../app/lib/contrato.ts";
import { aprovarPrototipo, assinar, cancelarCobranca, cobrancaDoCliente, cobrancasDoCliente, cobrancasDoPedido, confirmarPagamento, contratoDe, contratoParaAssinar, enviarProposta, garantirMensalidades, gravarAssinatura, gravarContratacao, gravarDadosLegais, informarPagamento, lerContratacao, pararAssinatura, propostaAtual, reabrirCobranca, responderProposta, resumoFinanceiro, temRegistroFinanceiro } from "../app/lib/contratacao.server.ts";
import { criarConta, ligarPedido } from "../app/lib/cliente.server.ts";
import { eventosDe, mudarSituacao } from "../app/lib/conversa.server.ts";
import { db, linhas, muda, transacao } from "../app/lib/db.server.ts";
import { codigoPix, documentoLegivel, ehData, hoje, lerChavePix, avisoAtraso, limiteMensalidade, multaDe, lerDocumento, maisDias, mesesACobrar, parcelas, situacaoCobranca } from "../app/lib/financeiro.ts";
import { apagarBriefing, criarBriefing, pegarBriefing } from "../app/lib/store.server.ts";
import { dbConfigFromEnv, migrate } from "../db/migrate.mjs";

test("parcelas somam o total", () => {
  for (const v of [0, 1, 100, 150_001, 999_999]) assert.equal(parcelas(v)[0] + parcelas(v)[1], v);
  assert.deepEqual(parcelas(150_001), [75_001, 75_000]);
});

test("CPF e CNPJ, inclusive o CNPJ com letras", () => {
  assert.equal(lerDocumento("529.982.247-25"), "52998224725");
  assert.equal(lerDocumento("11.222.333/0001-81"), "11222333000181");
  assert.equal(lerDocumento("12.abc.345/01DE-35"), "12ABC34501DE35");
  for (const s of ["", "529.982.247-26", "111.111.111-11", "11.222.333/0001-82", "00000000000000", "123"]) assert.equal(lerDocumento(s), null, s);
  assert.equal(documentoLegivel("12ABC34501DE35"), "CNPJ 12.ABC.345/01DE-35");
});

test("mensalidade atrasada: 5 dias corridos depois do vencimento", () => {
  const c = { tipo: "mensalidade", status: "aberta", vencimento: "2026-12-28", informadoEm: null } as const;
  assert.equal(limiteMensalidade(c, "2026-12-28"), null);
  assert.deepEqual(limiteMensalidade(c, "2026-12-29"), { limite: "2027-01-02", passou: false });
  assert.deepEqual(limiteMensalidade(c, "2027-01-02"), { limite: "2027-01-02", passou: false });
  assert.deepEqual(limiteMensalidade(c, "2027-01-03"), { limite: "2027-01-02", passou: true });
  for (const x of [{ tipo: "parcela1" }, { status: "paga" }, { informadoEm: "2026-12-30T10:00:00Z" }] as const) assert.equal(limiteMensalidade({ ...c, ...x }, "2027-01-03"), null);
});

test("multa de 2% só na mensalidade, a partir do dia seguinte ao vencimento", () => {
  const c = { tipo: "mensalidade", valor: 12_000, vencimento: "2026-12-28", informadoEm: null } as const;
  assert.equal(multaDe(c, "2026-12-28"), 0);
  assert.equal(multaDe(c, "2026-12-29"), 240);
  assert.equal(multaDe(c, "2027-03-01"), 240);
  // Avisou no dia do vencimento (23h30 de Brasília): a demora da conferência não gera multa.
  assert.equal(multaDe({ ...c, informadoEm: "2026-12-29T02:30:00Z" }, "2027-01-05"), 0);
  assert.equal(multaDe({ ...c, informadoEm: "2026-12-29T12:00:00Z" }, "2027-01-05"), 240);
  for (const tipo of ["parcela1", "parcela2", "avulsa"] as const) assert.equal(multaDe({ ...c, tipo }, "2027-01-05"), 0);
  assert.match(avisoAtraso({ ...c, tipo: "parcela2", status: "aberta" }, "2026-12-29"), /pausado/);
  assert.equal(avisoAtraso({ ...c, tipo: "parcela2", status: "aberta" }, "2026-12-28"), "");
});

test("código Pix igual ao exemplo do manual do Banco Central", () => {
  assert.equal(codigoPix({ chave: "123e4567-e12b-12d1-a456-426655440000", nome: "Fulano de Tal", cidade: "BRASILIA" }), "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D");
  const c = codigoPix({ chave: "a@b.com", nome: "Agência São João Comunicação Ltda", cidade: "São Gonçalo do Amarante", valor: 150_050, id: "MKABC234C12" });
  assert.match(c, /54071500\.50/);
  assert.match(c, /5925Agencia Sao Joao Comunica/);
  assert.match(c, /6014Sao Goncalo do62/);
  assert.ok(/^[\x20-\x7e]+$/.test(c));
});

test("chave Pix é conferida pelo tipo", () => {
  assert.equal(lerChavePix("celular", "(85) 98888-7777"), "+5585988887777");
  assert.equal(lerChavePix("celular", "+55 85 98888-7777"), "+5585988887777");
  assert.equal(lerChavePix("email", " A@B.com "), "a@b.com");
  for (const [t, s] of [["celular", "8888"], ["email", "x"], ["aleatoria", "abc"], ["documento", "123"], ["outra", "a@b.com"]]) assert.equal(lerChavePix(t, s), null, t);
});

test("datas e mensalidades", () => {
  assert.equal(maisDias("2026-12-28", 5), "2027-01-02");
  assert.equal(hoje(new Date("2027-01-01T01:00:00Z")), "2026-12-31");
  for (const s of ["2026-02-30", "2026-13-01", "x", ""]) assert.equal(ehData(s), false, s);
  assert.deepEqual(mesesACobrar("2026-11", 10, "2027-01-02").map((m) => m.vencimento), ["2026-11-10", "2026-12-10", "2027-01-10"]);
  assert.deepEqual(mesesACobrar("2027-03", 10, "2027-01-02"), []);
  assert.equal(situacaoCobranca({ status: "aberta", vencimento: "2027-01-01", informadoEm: null }, "2027-01-02").l, "Atrasada");
});

const cliente = { nome: "Ana {{VALOR}}", documento: "52998224725", endereco: "Rua A, 1", email: "ana@x.com" };
const pronta: Contratacao = { ...CONTRATACAO_VAZIA, liberado: true, nome: "Mídia Kest", documento: "11222333000181", endereco: "Rua B, 2", foro: "Fortaleza, CE" };
test("a assinatura só libera com os dados da agência e sem trecho a definir", () => {
  assert.deepEqual(pendenciasContrato(CONTRATACAO_VAZIA), ["Nome ou razão social da agência", "CPF ou CNPJ da agência", "Endereço da agência"]);
  assert.ok(pendenciasContrato({ ...pronta, contrato: `${pronta.contrato}\n[DEFINIR: x]` })[0].includes("[DEFINIR]"));
  assert.deepEqual(pendenciasContrato({ ...pronta, foro: "", contrato: `${pronta.contrato}\n{{FORO}}` }), ["Cidade do foro"]);
  assert.deepEqual(pendenciasContrato(pronta), []);
  assert.ok(pendenciasContrato({ ...pronta, contrato: pronta.contrato.replace("{{VALOR}}", "{{VALR}}") }).length >= 2);
  assert.ok(pendenciasContrato({ ...pronta, contrato: pronta.contrato.replace("{{/ENTREGA}}", "") }).length);
});
test("contrato preenchido em cada formato", () => {
  const d = { protocolo: "MKABC234", escopo: "Loja", prazo: "30 dias", valor: 300_000, mensal: 12_000, entregue: 600_000, cliente };
  const g = montarContrato(pronta, { ...d, plano: "gestao" });
  assert.match(g, /R\$ 3\.000, dividido em duas parcelas: R\$ 1\.500/);
  assert.match(g, /R\$ 120 por mês/);
  assert.match(g, /multa única de 2%.*5 dias corridos.*em até 24 horas/);
  assert.ok(!g.includes("## Entrega") && g.includes("Ana {{VALOR}}"));
  const e = montarContrato(pronta, { ...d, plano: "entrega", mensal: 0, entregue: 0 });
  assert.ok(e.includes("## Entrega") && !e.includes("## Mensalidade"));
  assert.match(g, /## Se quiser levar o site\nComo site entregue, este projeto custaria R\$ 6\.000\..*menor que R\$ 6\.000, você paga só a diferença/);
  assert.ok(!e.includes("levar o site"));
  // Proposta sem o valor do site entregue: a regra não entra com número zerado.
  assert.ok(!montarContrato(pronta, { ...d, plano: "gestao", entregue: 0 }).includes("levar o site"));
  assert.ok(!/\{\{[#/]/.test(g + e));
});

const temBanco = process.env.DB_NAME?.endsWith("_teste") && process.env.SESSION_SECRET;
const comBanco = { skip: temBanco ? false : "sem banco de teste" };
if (temBanco) {
  before(() => migrate(dbConfigFromEnv()!, () => {}));
  after(() => db().end());
}
let n = 0;
async function pedido() {
  const email = `c${Date.now()}${n++}@x.com`;
  const p = await criarBriefing({ tipo: "loja", plano: "gestao", nome: "Ana", empresa: "Loja", whatsapp: "85", email }, {}, null);
  const c = await criarConta({ nome: "Ana", email, whatsapp: "", senha: "12345678" });
  assert.ok("id" in c);
  await ligarPedido(p.id, c.id);
  return { b: p, cli: { id: c.id, email } };
}
const prop = { plano: "gestao" as const, escopo: "Loja completa", prazo: "30 dias", valor: 300_001, mensal: 12_000, entregue: 600_000, validade: maisDias(hoje(), 15) };
const prova = { ip: "1.2.3.4", navegador: "teste" };

test("transação desfaz tudo quando algo falha", comBanco, async () => {
  const { b } = await pedido();
  await assert.rejects(transacao(async () => { await mudarSituacao(b.id, "analise", "agencia"); throw new Error("x"); }));
  assert.equal((await pegarBriefing(b.id))!.status, "recebido");
  assert.equal((await eventosDe(b.id)).length, 0);
});

test("da proposta à entrega", comBanco, async () => {
  const { b, cli } = await pedido();
  const outro = await pedido();
  await gravarContratacao(CONTRATACAO_VAZIA);

  // Proposta vencida, trocada e respondida.
  await enviarProposta(b.id, { ...prop, validade: maisDias(hoje(), -1) });
  const velha = (await propostaAtual(b.id))!;
  assert.match((await responderProposta(b.id, velha.id, true))!, /venceu/);
  await enviarProposta(b.id, prop);
  const p = (await propostaAtual(b.id))!;
  assert.match((await responderProposta(b.id, velha.id, true))!, /trocada/);
  assert.match((await responderProposta(outro.b.id, p.id, true))!, /trocada/);
  const r = await Promise.all([responderProposta(b.id, p.id, true), responderProposta(b.id, p.id, false, "mudar")]);
  assert.equal(r.filter((x) => x === null).length, 1);
  if ((await pegarBriefing(b.id))!.status !== "assinatura") {
    await enviarProposta(b.id, prop);
    assert.equal(await responderProposta(b.id, (await propostaAtual(b.id))!.id, true), null);
  }

  // Sem dados e sem contrato liberado, não há o que assinar.
  assert.equal(await contratoParaAssinar(b, cli), null);
  await gravarDadosLegais(cli.id, { nome: "Ana Lima", documento: "52998224725", endereco: "Rua A, 1" });
  assert.equal(await contratoParaAssinar(b, cli), null);
  await gravarContratacao({ ...CONTRATACAO_VAZIA, liberado: true });
  assert.equal((await lerContratacao()).liberado, false);
  await gravarContratacao(pronta);
  const c = (await contratoParaAssinar(b, cli))!;
  assert.match(c.texto, /Ana Lima, CPF 529\.982\.247-25/);

  // Texto mudou depois de aberto: não assina. Dois cliques: assina uma vez.
  await gravarContratacao({ ...pronta, contrato: `${pronta.contrato}\nCláusula nova.` });
  assert.match((await assinar(b, cli, c.hash, prova))!, /mudou/);
  await gravarContratacao(pronta);
  const a = await Promise.all([assinar(b, cli, c.hash, prova), assinar(b, cli, c.hash, prova)]);
  assert.equal(a.filter((x) => x === null).length, 1);
  assert.equal((await contratoDe(b.id))!.texto, c.texto);
  assert.equal(await enviarProposta(b.id, prop), false);

  // Parcelas.
  let l = await cobrancasDoPedido(b.id);
  assert.deepEqual(l.map((x) => [x.tipo, x.valor, x.vencimento]), [["parcela1", 150_001, maisDias(hoje(), 5)]]);
  assert.equal(await cobrancaDoCliente(l[0].id, outro.cli.id), undefined);
  assert.equal(await informarPagamento(l[0].id), true);
  assert.equal(await informarPagamento(l[0].id), false);
  assert.equal((await pegarBriefing(b.id))!.status, "parcela1");
  assert.equal(await confirmarPagamento(l[0].id, outro.b.id, "Pix"), false);
  const pg = await Promise.all([confirmarPagamento(l[0].id, b.id, "Pix"), confirmarPagamento(l[0].id, b.id, "Pix")]);
  assert.equal(pg.filter(Boolean).length, 1);
  assert.equal((await pegarBriefing(b.id))!.status, "desenvolvimento");

  await mudarSituacao(b.id, "feedback", "agencia");
  const ap = await Promise.all([aprovarPrototipo(b.id, ""), aprovarPrototipo(b.id, "")]);
  assert.equal(ap.filter(Boolean).length, 1);
  l = (await cobrancasDoPedido(b.id)).filter((x) => x.tipo === "parcela2");
  assert.deepEqual(l.map((x) => x.valor), [150_000]);
  await confirmarPagamento(l[0].id, b.id, "Pix");
  assert.equal((await pegarBriefing(b.id))!.status, "entrega");

  // Registro financeiro impede apagar.
  assert.equal(await temRegistroFinanceiro(b.id), true);
  await assert.rejects(apagarBriefing(b.id));
  assert.ok((await linhas("SELECT id FROM contratos WHERE briefing_id = ?", [b.id])).length);
});

test("protótipo aprovado sem contrato não cria cobrança", comBanco, async () => {
  const { b } = await pedido();
  await mudarSituacao(b.id, "feedback", "agencia");
  assert.equal(await aprovarPrototipo(b.id, ""), true);
  assert.equal((await pegarBriefing(b.id))!.status, "parcela2");
  assert.equal((await cobrancasDoPedido(b.id)).length, 0);
  await apagarBriefing(b.id);
});

test("a multa entra no valor, nos totais e some quando não foi recebida", comBanco, async () => {
  const { b, cli } = await pedido();
  await gravarAssinatura(b.id, { valor: 12_025, dia: Math.min(28, Number(hoje().slice(8))), inicio: hoje().slice(0, 7) });
  await muda("UPDATE cobrancas SET status = 'cancelada' WHERE briefing_id <> ? AND status = 'aberta'", [b.id]);
  await muda("UPDATE cobrancas SET vencimento = ? WHERE briefing_id = ?", [maisDias(hoje(), -2), b.id]);
  const uma = async () => (await cobrancasDoCliente(cli.id))[0];
  const c = await uma();
  assert.equal(c.multa, 241);
  const soma = (await cobrancasDoPedido(b.id)).reduce((s, x) => s + x.valor + x.multa, 0);
  const t = await resumoFinanceiro();
  assert.deepEqual([t.receber, t.atrasado], [soma, soma]);
  await confirmarPagamento(c.id, b.id, "Pix", true);
  assert.equal((await uma()).multa, 241);
  assert.equal((await resumoFinanceiro()).recebido - t.recebido, 12_266);
  await reabrirCobranca(c.id, b.id);
  await confirmarPagamento(c.id, b.id, "Pix");
  assert.equal((await uma()).multa, 0);
  await pararAssinatura(b.id);
});

test("mensalidade é criada uma vez por mês e para quando desligada", comBanco, async () => {
  const { b, cli } = await pedido();
  const mes = hoje().slice(0, 7);
  await gravarAssinatura(b.id, { valor: 12_000, dia: 1, inicio: mes });
  const antes = (await cobrancasDoCliente(cli.id)).length;
  assert.ok(antes >= 1);
  await Promise.all([garantirMensalidades(true), garantirMensalidades(true)]);
  assert.equal((await cobrancasDoCliente(cli.id)).length, antes);
  const c = (await cobrancasDoCliente(cli.id))[0];
  assert.equal(await cancelarCobranca(c.id, b.id), true);
  await garantirMensalidades(true);
  assert.equal((await cobrancasDoCliente(cli.id)).length, antes - 1);
  await pararAssinatura(b.id);
  await muda("DELETE FROM cobrancas WHERE briefing_id = ?", [b.id]);
  await garantirMensalidades(true);
  assert.equal((await cobrancasDoPedido(b.id)).length, 0);
});
