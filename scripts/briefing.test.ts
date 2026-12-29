import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { CAMPOS, errosDe, limpar, resumo } from "../app/lib/briefing.ts";
import base from "../app/lib/base-kest.json" with { type: "json" };
import { MODELOS } from "../app/lib/modelos.ts";
import { PROJETOS, SERVICOS } from "../app/lib/site.ts";

const completo = { tipo: "loja", objetivo: "Vender", empresa: "Loja X", ramo: "Roupas", visual: "modelo", plano: "gestao", nome: "Ana", whatsapp: "(85) 99999-0000", email: "ana@x.com.br" };

test("briefing completo não tem erros", () => assert.deepEqual(errosDe(CAMPOS, limpar(completo)), {}));

test("aponta cada campo obrigatório vazio", () =>
  assert.deepEqual(Object.keys(errosDe(CAMPOS, {})).sort(), ["email", "empresa", "nome", "objetivo", "plano", "ramo", "tipo", "visual"]));

test("pergunta que só existe em um tipo só é exigida nele", () => {
  assert.ok(errosDe(CAMPOS, limpar({ ...completo, tipo: "sistema" })).rotina);
  assert.equal(errosDe(CAMPOS, limpar(completo)).rotina, undefined);
  // Não cuidamos de site feito por outra pessoa: o tipo antigo não é aceito.
  assert.ok(errosDe(CAMPOS, limpar({ ...completo, tipo: "suporte" })).tipo);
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

test("modelo: só com visual de modelo, só os do tipo, e a escolha do endereço vale", () => {
  const r = { ...completo, tipo: "landing", modelo: "landing-prato" };
  assert.equal(limpar(r).modelo, "landing-prato");
  assert.equal(limpar({ ...r, tipo: "institucional" }).modelo, undefined);
  assert.equal(limpar({ ...r, visual: "exclusivo" }).modelo, undefined);
  assert.equal(limpar({ ...r, tipo: "outro", modelo: "nao-sei" }).modelo, undefined, "outro tipo de projeto não tem modelo");
  assert.equal(limpar({ ...r, tipo: "sistema", modelo: "sistema-oficina" }).modelo, "sistema-oficina");
  assert.deepEqual(errosDe(CAMPOS, limpar({ ...r, modelo: "" })), {});
  assert.deepEqual(limpar({ tipo: "landing", visual: "modelo", modelo: "landing-prato" }), { tipo: "landing", visual: "modelo", modelo: "landing-prato" });
});

test("todo modelo pronto na Base Kest está em /modelos, com exemplo, vídeo e fotos", () => {
  assert.deepEqual(MODELOS.map((m) => m.id).sort(), Object.keys(base.layouts).filter((l) => l !== "em-branco" && l !== "sistema-agenda").sort());
  for (const m of MODELOS) {
    assert.ok(m.id.startsWith(`${m.tipo}-`));
    for (const f of ["index.html", "video.mp4", "capa.webp", "celular.webp"]) assert.ok(existsSync(`public/modelos/${m.id}/${f}`), `${m.id}/${f}: rode scripts/make-modelos.mjs`);
    const h = readFileSync(`public/modelos/${m.id}/index.html`, "utf8");
    assert.match(h, /noindex/);
    assert.match(h, /O negócio é inventado/);
    assert.ok(h.includes(`/briefing?tipo=${m.tipo}&amp;visual=modelo&amp;modelo=${m.id}`));
    assert.doesNotMatch(h, /googleapis|gstatic/);
  }
});

test("resumo usa os rótulos", () => {
  assert.equal(resumo(limpar(completo))[0].itens[0].valor, "Loja virtual");
});

test("todo projeto tem imagem e todo slug é único", () => {
  for (const p of PROJETOS) assert.ok(existsSync(`public/portfolio/${p.id}.webp`), p.id);
  assert.equal(new Set(SERVICOS.map((s) => s.slug)).size, SERVICOS.length);
});
