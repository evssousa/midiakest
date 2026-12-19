// Contas, posse dos pedidos e conversas, com um MariaDB de verdade.
// Só roda em banco com nome terminado em "_teste", porque apaga as tabelas:
//   DB_NAME=midiakest_teste DB_USER=... SESSION_SECRET=... npm test
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { atualizarConta, clienteAtual, criarConta, entrar, lerConvite, ligarPedido, linkConvite, linkSenha, linkSenhaValido, trocarSenha, usarLinkSenha } from "../app/lib/cliente.server.ts";
import { abrirChamado, chamadoDoCliente, escrever, eventosDe, idDoPedido, lerMensagens, mudarSituacao, pedidosDoCliente, pendencias } from "../app/lib/conversa.server.ts";
import { db, linhas, muda } from "../app/lib/db.server.ts";
import { erroConta, urlPrototipo, voltaSegura } from "../app/lib/pedidos.ts";
import { apagarBriefing, criarBriefing, pegarBriefing } from "../app/lib/store.server.ts";
import { dbConfigFromEnv, migrate } from "../db/migrate.mjs";

test("só aceita protótipo em https", () => {
  assert.equal(urlPrototipo(" https://x.com/a "), "https://x.com/a");
  for (const s of ["", "x.com", "http://x.com", "javascript:alert(1)", "data:text/html,x"]) assert.equal(urlPrototipo(s), null, s);
});
test("volta só para a área do cliente", () => {
  assert.equal(voltaSegura("/cliente/pedido/MKABC234"), "/cliente/pedido/MKABC234");
  for (const s of [null, "", "https://mal.com", "//mal.com", "/cliente/../admin", "/clientes", "/cliente//mal.com?x"]) assert.equal(voltaSegura(s), "/cliente", String(s));
});
test("confere os dados da conta", () => {
  assert.equal(erroConta({ nome: "Ana", email: "a@x.com", senha: "12345678" }), null);
  for (const c of [{ nome: "" }, { email: "a@x" }, { senha: "1234567" }, { senha: "a".repeat(201) }]) assert.ok(erroConta(c));
});

const temBanco = process.env.DB_NAME?.endsWith("_teste") && process.env.SESSION_SECRET;
const comBanco = { skip: temBanco ? false : "sem banco de teste" };
const r = { tipo: "loja", plano: "gestao", nome: "Ana", empresa: "Loja X", whatsapp: "85", email: "ana@x.com" };
const com = (cookie: string) => new Request("http://x/cliente", { headers: { Cookie: cookie.split(";")[0] } });

if (temBanco) {
  before(async () => {
    const t = await linhas("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()");
    const c = await db().getConnection();
    await c.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const { t: nome } of t) await c.query(`DROP TABLE \`${nome}\``);
    await c.query("SET FOREIGN_KEY_CHECKS = 1");
    c.release();
    await migrate(dbConfigFromEnv()!, () => {});
  });
  after(() => db().end());
}

test("migração 003 pode rodar duas vezes e traduz as situações antigas", comBanco, async () => {
  const { id } = await criarBriefing(r, {}, null);
  await muda("UPDATE briefings SET status = 'conversa' WHERE id = ?", [id]);
  await muda("DELETE FROM schema_migrations WHERE version LIKE '003%'");
  assert.deepEqual(await migrate(dbConfigFromEnv()!, () => {}), ["003_area_do_cliente"]);
  assert.equal((await pegarBriefing(id))!.status, "analise");
  await apagarBriefing(id);
});

test("convite liga o pedido uma única vez, e um cliente não vê o pedido do outro", comBanco, async () => {
  const p = await criarBriefing(r, {}, null);
  assert.equal((await pegarBriefing(p.id))!.status, "recebido");
  const token = (await linkConvite(p.id)).split("/").at(-1)!;
  assert.equal((await lerConvite(token))!.protocolo, p.protocolo);
  assert.equal(await lerConvite(`${token}x`), null);

  const ana = await criarConta({ nome: "Ana", email: " ANA@x.com ", whatsapp: "", senha: "senha-da-ana" });
  const bia = await criarConta({ nome: "Bia", email: "bia@x.com", whatsapp: "", senha: "senha-da-bia" });
  assert.ok("id" in ana && "id" in bia);
  assert.deepEqual(await criarConta({ nome: "Outra", email: "ana@x.com", whatsapp: "", senha: "12345678" }), { existe: true });

  assert.equal(await ligarPedido(p.id, ana.id), true);
  assert.equal(await ligarPedido(p.id, bia.id), false);
  assert.equal(await lerConvite(token), null);
  assert.equal(await idDoPedido(p.protocolo, ana.id), p.id);
  assert.equal(await idDoPedido(p.protocolo, bia.id), null);
  assert.equal((await pedidosDoCliente(bia.id)).length, 0);

  const h = await abrirChamado(ana.id, "Não abre", "Detalhe", p.id);
  assert.ok("id" in h);
  assert.equal((await chamadoDoCliente(h.id, ana.id))!.empresa, "Loja X");
  assert.equal(await chamadoDoCliente(h.id, bia.id), undefined);

  // Recados: só conta como novo o que veio do outro lado.
  assert.equal(await escrever({ briefing: p.id }, "agencia", "Olá"), null);
  assert.equal((await pedidosDoCliente(ana.id))[0].novas, 1);
  assert.equal((await lerMensagens({ briefing: p.id }, "cliente"))[0].texto, "Olá");
  assert.equal((await pedidosDoCliente(ana.id))[0].novas, 0);
  assert.ok(await escrever({ briefing: p.id }, "cliente", "   "));
  await escrever({ briefing: p.id }, "cliente", "Oi");
  assert.deepEqual(await pendencias(), { chamados: 1, meus: 0, passados: 0, recados: 1 });
  await escrever({ chamado: h.id }, "agencia", "Resposta");
  assert.equal((await chamadoDoCliente(h.id, ana.id))!.status, "respondido");

  // O protótipo só pode ser respondido uma vez.
  assert.equal(await mudarSituacao(p.id, "parcela2", "cliente", "", "feedback"), false);
  await mudarSituacao(p.id, "feedback", "agencia");
  assert.deepEqual(await Promise.all([mudarSituacao(p.id, "parcela2", "cliente", "", "feedback"), mudarSituacao(p.id, "ajustes", "cliente", "x", "feedback")]).then((l) => l.filter(Boolean).length), 1);
  assert.equal((await eventosDe(p.id)).length, 2);

  // Apagar o pedido leva recados e histórico; o chamado fica.
  await apagarBriefing(p.id);
  assert.equal((await linhas("SELECT id FROM mensagens WHERE briefing_id = ?", [p.id])).length, 0);
  assert.equal((await chamadoDoCliente(h.id, ana.id))!.briefingId, null);
});

test("trocar a senha encerra as outras sessões; link de senha vale uma vez", comBanco, async () => {
  const c = await criarConta({ nome: "Caio", email: "caio@x.com", whatsapp: "", senha: "primeira-senha" });
  assert.ok("id" in c);
  await atualizarConta(c.id, "Caio Lima", "85");
  assert.equal((await clienteAtual(com(c.cookie)))!.nome, "Caio Lima");
  assert.equal(await clienteAtual(com(c.cookie.replace(/=./, "=A"))), null);
  assert.ok("erro" in (await trocarSenha(com(""), c.id, "errada", "segunda-senha")));
  const t = await trocarSenha(com(""), c.id, "primeira-senha", "segunda-senha");
  assert.ok("cookie" in t);
  assert.equal(await clienteAtual(com(c.cookie)), null);
  assert.ok(await clienteAtual(com(t.cookie)));

  const token = (await linkSenha(c.id)).split("/").at(-1)!;
  assert.equal(await linkSenhaValido(token), c.id);
  const usos = await Promise.all([usarLinkSenha(token, "terceira-senha"), usarLinkSenha(token, "quarta-senha")]);
  assert.equal(usos.filter(Boolean).length, 1);
  assert.equal(await clienteAtual(com(t.cookie)), null);

  const vencido = (await linkSenha(c.id)).split("/").at(-1)!;
  await muda("UPDATE links_acesso SET expira_em = UTC_TIMESTAMP() - INTERVAL 1 MINUTE");
  assert.equal(await usarLinkSenha(vencido, "quinta-senha"), null);
});

test("bloqueia depois de 5 senhas erradas", comBanco, async () => {
  const req = () => new Request("http://x", { headers: { "x-forwarded-for": "10.9.9.9" } });
  for (let i = 0; i < 5; i++) assert.deepEqual(await entrar(req(), i % 2 ? "nao@existe.com" : "bia@x.com", "errada"), { erro: "E-mail ou senha incorretos." });
  assert.match(((await entrar(req(), "bia@x.com", "senha-da-bia")) as { erro: string }).erro, /Muitas tentativas/);
});
