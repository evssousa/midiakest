// O que o painel da agência diz em cada situação do pedido e as mensagens do WhatsApp.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FUNCOES } from "../app/lib/acessos.ts";
import { agora } from "../app/lib/passo.ts";
import { SITUACOES } from "../app/lib/pedidos.ts";
import { zapAcesso, zapCobranca, zapPara, zapSituacao } from "../app/lib/zap.ts";

const aqui = "/admin/briefing/7";
test("toda situação da agência tem um botão, e a do cliente tem o lembrete", () => {
  for (const [s, { vez }] of Object.entries(SITUACOES)) {
    const p = agora(s, { aqui });
    assert.ok(p.titulo && p.texto, s);
    if (vez === "agencia") assert.ok(p.botoes.length && !p.lembrar, s);
    if (vez === "cliente") assert.ok(p.lembrar, s);
  }
});
test("o próximo passo acompanha a proposta, o termo, o pagamento e a conferência", () => {
  assert.equal(agora("proposta", { aqui, vencida: true }).titulo, "A proposta venceu");
  assert.equal(agora("assinatura", { aqui, liberado: false }).botoes[0].to, "/admin/ajustes?parte=termo");
  assert.equal(agora("parcela1", { aqui, conferir: true }).botoes[0].l, "Conferir pagamento");
  assert.equal(agora("ajustes", { aqui, comentarios: 2 }).botoes[0].to, `${aqui}/revisar`);
  assert.equal(agora("entrega", { aqui, faltam: 0 }).concluir, true);
  assert.equal(agora("entrega", { aqui, semSite: true }).botoes[1].to, "/admin/sites?parte=ligar&pedido=7");
});
test("ninguém recebe botão de uma tela que não pode abrir", () => {
  const dev = FUNCOES.dev.tem;
  for (const s of Object.keys(SITUACOES)) for (const x of [{}, { conferir: true }, { vencida: true }, { liberado: false }]) assert.ok(!agora(s, { aqui, acessos: dev, ...x }).botoes.some((b) => /contratacao|ajustes\?/.test(b.to)), s);
  for (const s of ["desenvolvimento", "ajustes", "entrega"]) assert.deepEqual(agora(s, { aqui, acessos: FUNCOES.financeiro.tem }).botoes, []);
});
test("mensagens do WhatsApp", () => {
  assert.ok(zapPara("(85) 90000-0000", "Oi, tudo bem?").startsWith("https://wa.me/5585900000000?text=Oi%2C"));
  assert.ok(zapPara("+1 555 010 0000", "a").startsWith("https://wa.me/15550100000?"));
  assert.ok(zapPara("", "a").startsWith("https://wa.me/?text="));
  const p = { nome: "Ana Paula", empresa: "Clínica" };
  for (const s of Object.keys(SITUACOES)) assert.match(zapSituacao(p, s, "https://x"), /^Olá, Ana! .*Clínica.* https:\/\/x$/);
  assert.match(zapAcesso(p, "proposta", "https://x"), /7 dias/);
  const c = { descricao: "Março", valor: 10_000, multa: 200, vencimento: "2026-03-10" };
  assert.match(zapCobranca(p, c, "2026-03-12", "https://x"), /R\$\s102,00, venceu em 10\/03\/2026/);
  assert.match(zapCobranca(p, c, "2026-03-10", "https://x"), /vence hoje/);
});
