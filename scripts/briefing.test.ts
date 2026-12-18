import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { CAMPOS, errosDe, limpar, mensagemWhatsapp, resumo } from "../app/lib/briefing.ts";
import { PROJETOS, SERVICOS } from "../app/lib/site.ts";

const completo = { tipo: "loja", objetivo: "Vender", empresa: "Loja X", ramo: "Roupas", plano: "gestao", nome: "Ana", whatsapp: "(85) 99999-0000", email: "ana@x.com.br" };

test("briefing completo não tem erros", () => assert.deepEqual(errosDe(CAMPOS, limpar(completo)), {}));

test("aponta cada campo obrigatório vazio", () =>
  assert.deepEqual(Object.keys(errosDe(CAMPOS, {})).sort(), ["email", "empresa", "nome", "objetivo", "plano", "ramo", "tipo", "whatsapp"]));

test("pergunta que só existe em um tipo só é exigida nele", () => {
  assert.ok(errosDe(CAMPOS, limpar({ ...completo, tipo: "sistema" })).rotina);
  assert.ok(errosDe(CAMPOS, limpar({ ...completo, tipo: "suporte" })).problema);
});

test("limpar descarta campo desconhecido, opção inválida e resposta de outro tipo", () => {
  const r = limpar({ ...completo, admin: "1", prazo: "ontem", rotina: "x", paginas: ["Início", "Início", "Hack", 3], produtos: "Até 30" });
  assert.equal(r.admin, undefined);
  assert.equal(r.prazo, undefined);
  assert.equal(r.rotina, undefined);
  assert.deepEqual(r.paginas, ["Início"]);
  assert.equal(r.produtos, "Até 30");
});

test("limpar aguenta entrada estranha e corta texto longo", () => {
  for (const x of [null, 3, "a", []]) assert.deepEqual(limpar(x), {});
  assert.equal(limpar({ nome: "a".repeat(999) }).nome.length, 120);
});

test("e-mail e telefone inválidos", () => {
  assert.ok(errosDe(CAMPOS, { ...completo, email: "ana@x" }).email);
  assert.ok(errosDe(CAMPOS, { ...completo, whatsapp: "9999" }).whatsapp);
});

test("resumo e mensagem usam os rótulos", () => {
  assert.equal(resumo(limpar(completo))[0].itens[0].valor, "Loja virtual");
  const m = mensagemWhatsapp({ ...completo, objetivo: "x".repeat(2000) }, "MKABC234");
  assert.match(m, /MKABC234/);
  assert.match(m, /Site cuidado/);
  assert.ok(m.length < 700);
});

test("todo projeto tem imagem e todo slug é único", () => {
  for (const p of PROJETOS) assert.ok(existsSync(`public/portfolio/${p.id}.webp`), p.id);
  assert.equal(new Set(SERVICOS.map((s) => s.slug)).size, SERVICOS.length);
});
