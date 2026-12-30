// Funções, acessos e contas da equipe. A parte com banco só roda em banco terminado em "_teste" (ver cliente.test.ts).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { acessosDe, ehComigo, FUNCAO_IDS, inicioDe, lerLista, TODOS } from "../app/lib/acessos.ts";
import { abrirSessao, conferir, exigir, exigirAdmin, hashPassword, login, mudarPrincipal, PRINCIPAL, quemE, type Quem } from "../app/lib/auth.server.ts";
import { aprovarPrototipo, cobrancasDoPedido, confirmarPagamento, enviarProposta, faltaPagar } from "../app/lib/contratacao.server.ts";
import { escrever, lerMensagens, mudarSituacao, pendencias } from "../app/lib/conversa.server.ts";
import { apagarConfig, db, linhas, muda } from "../app/lib/db.server.ts";
import { anotar, apagarFuncionario, bloquear, criarFuncionario, lerLinkEquipe, limparRegistros, linkEquipe, listarEquipe, registros, salvarFuncionario, trocarSenhaEquipe, usarLinkEquipe } from "../app/lib/equipe.server.ts";
import { hoje, maisDias } from "../app/lib/financeiro.ts";
import { criarBriefing } from "../app/lib/store.server.ts";
import { dbConfigFromEnv, migrate } from "../db/migrate.mjs";

test("funções somam acessos e cada uma vê só a sua parte", () => {
  const dev = acessosDe(["dev"], []);
  for (const a of ["recados", "chamados", "clientes", "propostas", "financeiro", "precos", "ajustes", "apagar"] as const) assert.ok(!dev.includes(a), a);
  assert.ok(!acessosDe(["financeiro"], []).includes("desenvolver") && !acessosDe(["atendimento"], []).includes("financeiro"));
  assert.deepEqual(acessosDe(["dev", "financeiro"], ["chamados"]), TODOS.filter((a) => ["pedidos", "situacao", "desenvolver", "sites", "propostas", "financeiro", "chamados"].includes(a)));
  assert.deepEqual([acessosDe(["admin"], []), acessosDe([], [])], [TODOS, []]);
  assert.deepEqual(lerLista(FUNCAO_IDS, ["admin ", "dev", "dono", "dev"]), ["dev"]);
  assert.deepEqual([inicioDe(["chamados"]), inicioDe(TODOS), inicioDe(["recados"])], ["/admin/chamados", "/admin", "/admin/conta"]);
  assert.deepEqual([ehComigo("ajustes", dev), ehComigo("analise", dev), ehComigo("parcela1", TODOS)], [true, false, false]);
});
test("sem o acesso, a ação é barrada", () => {
  const q: Quem = { id: 1, nome: "Bia", email: "", admin: false, acessos: ["pedidos"] };
  assert.throws(() => conferir(q, "financeiro", "propostas"), (e) => e instanceof Response && e.status === 403);
  conferir(q, "financeiro", "pedidos");
});

const temBanco = process.env.DB_NAME?.endsWith("_teste") && process.env.SESSION_SECRET;
const comBanco = { skip: temBanco ? false : "sem banco de teste" };
const com = (cookie: string, init?: RequestInit) => new Request("http://x/admin", { ...init, headers: { Cookie: cookie.split(";")[0], ...init?.headers } });
const pedir = () => new Request("http://x/admin/login", { headers: { "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 1e6)}` } });
const status = async (p: Promise<unknown>) => p.then(() => 200, (e) => (e instanceof Response ? e.status : Promise.reject(e)));
let n = 0;
const novo = async (funcoes: ("dev" | "financeiro" | "atendimento" | "admin")[], extras: ("chamados" | "pedidos")[] = []) => {
  const email = `eq${Date.now()}${n++}@x.com`;
  const r = await criarFuncionario({ nome: "Bruno Alves", email, funcoes, extras });
  assert.ok("id" in r);
  return { id: r.id, email, cookie: (await usarLinkEquipe((await linkEquipe(r.id)).split("/").at(-1)!, "senha-do-bruno"))! };
};

if (temBanco) {
  before(async () => {
    await migrate(dbConfigFromEnv()!, () => {});
    process.env.ADMIN_EMAIL = "dono@x.com";
    process.env.ADMIN_PASSWORD_HASH = await hashPassword("senha-do-dono");
  });
  after(() => db().end());
}

test("convite de uso único, entrada e troca de senha", comBanco, async () => {
  const mail = `bia${Date.now()}@x.com`; // muda a cada vez: dá para repetir no mesmo banco
  const r = await criarFuncionario({ nome: "Bia", email: mail, funcoes: ["dev"], extras: ["pedidos"] });
  assert.ok("id" in r);
  assert.equal((await listarEquipe()).find((f) => f.id === r.id)!.extras.length, 0); // já vem com a função
  assert.ok("erro" in (await criarFuncionario({ nome: "X", email: mail, funcoes: ["dev"], extras: [] })));
  assert.ok("erro" in (await criarFuncionario({ nome: "X", email: "dono@x.com", funcoes: ["dev"], extras: [] })));
  assert.ok("erro" in (await criarFuncionario({ nome: "X", email: "sem@x.com", funcoes: [], extras: [] })));
  assert.equal((await login(pedir(), mail, "")).ok, false); // sem senha criada, ninguém entra

  const t1 = (await linkEquipe(r.id)).split("/").at(-1)!;
  const t2 = (await linkEquipe(r.id)).split("/").at(-1)!;
  assert.deepEqual([await lerLinkEquipe(t1), (await lerLinkEquipe(t2))?.email], [null, mail]);
  const usos = await Promise.all([usarLinkEquipe(t2, "primeira-senha"), usarLinkEquipe(t2, "primeira-senha")]);
  assert.equal(usos.filter(Boolean).length, 1);
  assert.equal(await lerLinkEquipe(t2), null);

  const e = await login(pedir(), ` ${mail.toUpperCase()} `, "primeira-senha");
  assert.ok(e.ok);
  assert.equal((await quemE(com(e.cookie)))!.nome, "Bia");
  assert.equal((await login(pedir(), mail, "senha-do-dono")).ok, false);
  assert.ok("erro" in (await trocarSenhaEquipe(com(e.cookie), r.id, "errada", "segunda-senha")));
  const s = await trocarSenhaEquipe(com(e.cookie), r.id, "primeira-senha", "segunda-senha");
  assert.ok("cookie" in s);
  assert.deepEqual([await quemE(com(e.cookie)), (await quemE(com(s.cookie)))?.id], [null, r.id]);
});

test("o dono muda o próprio e-mail e a senha, e o acesso antigo deixa de valer", comBanco, async () => {
  await apagarConfig(PRINCIPAL);
  try {
    const velho = await login(pedir(), "dono@x.com", "senha-do-dono");
    assert.ok(velho.ok);
    const mail = `dono${Date.now()}@x.com`;
    const troca = (d: { email?: string; atual?: string; nova?: string }) => mudarPrincipal(pedir(), { email: mail, atual: "senha-do-dono", nova: "minha-senha-nova", ...d });
    const outro = await novo(["dev"]);
    for (const d of [{ atual: "errada" }, { nova: "curta" }, { email: "sem-arroba" }, { email: outro.email }, { email: "dono@x.com", nova: "" }]) assert.ok("erro" in (await troca(d)), JSON.stringify(d));
    assert.ok(await quemE(com(velho.cookie))); // nada mudou ainda

    const r = await troca({ email: ` ${mail.toUpperCase()} ` });
    assert.ok("cookie" in r);
    assert.deepEqual([await quemE(com(velho.cookie)), (await quemE(com(r.cookie)))?.email], [null, mail]);
    assert.equal((await login(pedir(), "dono@x.com", "senha-do-dono")).ok, false);
    assert.equal((await login(pedir(), mail, "senha-do-dono")).ok, false);
    assert.equal((await login(pedir(), mail, "minha-senha-nova")).ok, true);
    assert.ok("erro" in (await criarFuncionario({ nome: "X", email: mail, funcoes: ["dev"], extras: [] })));
    // a senha não fica guardada, só o hash
    assert.ok(!(await linhas("SELECT valor FROM configuracoes WHERE chave = ?", [PRINCIPAL]))[0].valor.includes("minha-senha-nova"));

    const s = await mudarPrincipal(pedir(), { email: "dono2@x.com", atual: "minha-senha-nova", nova: "" });
    assert.ok("cookie" in s); // só o e-mail: a senha continua
    assert.equal((await login(pedir(), "dono2@x.com", "minha-senha-nova")).ok, true);
  } finally {
    await apagarConfig(PRINCIPAL);
  }
  assert.equal((await login(pedir(), "dono@x.com", "senha-do-dono")).ok, true); // emergência: volta o das variáveis
});

test("o acesso muda na hora, e bloquear ou apagar encerra a sessão", comBanco, async () => {
  const f = await novo(["atendimento"]);
  assert.equal(await status(exigir(com(f.cookie), "chamados")), 200);
  assert.deepEqual([await status(exigir(com(f.cookie), "financeiro")), await status(exigirAdmin(com(f.cookie))), await status(exigir(new Request("http://x/admin")))], [403, 403, 302]);
  assert.equal(await salvarFuncionario(f.id, { nome: "Bruno", email: f.email, funcoes: ["financeiro"], extras: [] }), null);
  assert.deepEqual([await status(exigir(com(f.cookie), "financeiro")), await status(exigir(com(f.cookie), "chamados"))], [200, 403]);
  assert.equal(await status(exigir(com(f.cookie, { method: "POST", headers: { Origin: "https://mal.com", Host: "x" } }), "financeiro")), 403);
  const t = (await linkEquipe(f.id)).split("/").at(-1)!;
  await bloquear(f.id, true);
  assert.deepEqual([await quemE(com(f.cookie)), (await login(pedir(), f.email, "senha-do-bruno")).ok, await lerLinkEquipe(t)], [null, false, null]);
  await bloquear(f.id, false);
  assert.equal(await quemE(com(f.cookie)), null); // precisa entrar de novo
  assert.ok((await login(pedir(), f.email, "senha-do-bruno")).ok);
  await apagarFuncionario(f.id);
  assert.equal((await login(pedir(), f.email, "senha-do-bruno")).ok, false);
});

test("conta principal e administrador convidado", comBanco, async () => {
  const d = await login(pedir(), "dono@x.com", "senha-do-dono");
  assert.ok(d.ok);
  const q = await exigirAdmin(com(d.cookie));
  assert.deepEqual([q.id, q.nome, q.acessos], [null, "", TODOS]);
  assert.equal((await exigirAdmin(com((await novo(["admin"])).cookie))).admin, true);
  // Sessão assinada com outro e-mail principal ou com funcionário que não existe não vale.
  assert.deepEqual([await quemE(com(await abrirSessao({ admin: "outro@x.com" }))), await quemE(com(await abrirSessao({ f: 999_999, v: 1 })))], [null, null]);
});

test("recados: quem respondeu, e ler sem responder não marca como lido", comBanco, async () => {
  const b = await criarBriefing({ tipo: "loja", plano: "gestao", nome: "Ana", empresa: "Loja", email: "a@x.com" }, {}, null);
  const antes = (await pendencias()).recados;
  await escrever({ briefing: b.id }, "cliente", "Oi");
  await lerMensagens({ briefing: b.id }, "agencia", false);
  assert.equal((await pendencias()).recados, antes + 1);
  await escrever({ briefing: b.id }, "agencia", "Olá", "Bruno Alves");
  assert.deepEqual((await lerMensagens({ briefing: b.id }, "cliente")).map((m) => m.por), ["", "Bruno"]);
  assert.deepEqual((await lerMensagens({ briefing: b.id }, "agencia")).map((m) => m.por), ["", "Bruno Alves"]);
  assert.equal((await pendencias()).recados, antes);
});

test("sem o financeiro, o pedido não passa por cima do pagamento", comBanco, async () => {
  const b = await criarBriefing({ tipo: "loja", plano: "gestao", nome: "Ana", empresa: "Loja", email: "a@x.com" }, {}, null);
  const pode = async (s: Parameters<typeof faltaPagar>[1]) => (await faltaPagar(b.id, s)) === null;
  assert.deepEqual([await pode("pausado"), await pode("desenvolvimento"), await pode("parcela1")], [true, false, false]);
  await enviarProposta(b.id, { plano: "gestao", escopo: "Loja", prazo: "30 dias", valor: 100_000, mensal: 9_900, validade: maisDias(hoje(), 5) });
  const [p] = await linhas("SELECT id FROM propostas WHERE briefing_id = ?", [b.id]);
  await muda("INSERT INTO contratos (briefing_id, proposta_id, texto, hash, nome, documento, email, ip, navegador, assinado_em) VALUES (?,?,'t',REPEAT('a',64),'Ana','1','a','1','n',UTC_TIMESTAMP())", [b.id, p.id]);
  await muda("INSERT INTO cobrancas (briefing_id, chave, tipo, descricao, valor, vencimento) VALUES (?,'parcela1','parcela1','1ª',50000,?)", [b.id, hoje()]);
  assert.equal(await pode("desenvolvimento"), false);
  await confirmarPagamento((await cobrancasDoPedido(b.id))[0].id, b.id, "Pix");
  assert.deepEqual([await pode("desenvolvimento"), await pode("feedback"), await pode("entrega"), await pode("concluido")], [true, true, false, false]);
  await mudarSituacao(b.id, "feedback", "agencia");
  await aprovarPrototipo(b.id, "");
  assert.equal(await pode("entrega"), false);
  await confirmarPagamento((await cobrancasDoPedido(b.id)).find((c) => c.tipo === "parcela2")!.id, b.id, "Pix");
  assert.deepEqual([await pode("entrega"), await pode("concluido")], [true, true]);
});

test("registro do que foi feito", comBanco, async () => {
  const q = { id: 1, nome: "Bruno", email: "", admin: false, acessos: [] };
  await anotar(q, "x".repeat(900), "/admin");
  await anotar({ ...q, nome: "" }, "Salvou");
  const [a, b] = await registros();
  assert.deepEqual([a.quem, b.quem, b.texto.length], ["Conta principal", "Bruno", 400]);
  await muda("UPDATE equipe_registros SET criado_em = UTC_TIMESTAMP() - INTERVAL 400 DAY WHERE id = ?", [b.id]);
  await limparRegistros();
  assert.ok(!(await registros()).some((r) => r.id === b.id));
  await muda("DELETE FROM schema_migrations WHERE version LIKE '008%'");
  assert.deepEqual(await migrate(dbConfigFromEnv()!, () => {}), ["008_equipe"]);
});
