// Avisos, arquivos, comentários no protótipo, conferência, duas etapas, extras, indicação, notas, vigia e relatório.
// A parte com banco só roda em banco terminado em "_teste" (ver cliente.test.ts).
import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { erroArquivos, ARQUIVO_MAX } from "../app/lib/arquivos.ts";
import { donoDoArquivo, prepararArquivo } from "../app/lib/arquivos.server.ts";
import { confirmarCodigo, exigir, hashPassword, login, quemE } from "../app/lib/auth.server.ts";
import { empurrar, ligarAparelho } from "../app/lib/avisos.server.ts";
import { criarConta, ligarPedido } from "../app/lib/cliente.server.ts";
import { faltamNa, itensDa, marcar as conferirItens } from "../app/lib/conferencia.ts";
import { cancelarCobranca, cobrancasDoPedido, confirmarPagamento, enviarProposta, reabrirCobranca } from "../app/lib/contratacao.server.ts";
import { abrirChamado, anotarChamado, avaliarChamado, chamado, eventosDe, lerMensagens, escrever, mudarChamado, mudarSituacao, notasDo, passarChamado, pendencias } from "../app/lib/conversa.server.ts";
import { apagarConfig, db, gravarConfig, linhas, muda } from "../app/lib/db.server.ts";
import { depoimentosPublicos, gravarDepoimento, publicarDepoimento, retirarDepoimento } from "../app/lib/depoimentos.server.ts";
import { base32, codigo, confere, desligar2e, EXIGIR, ligar2e, novoSegredo, passoDe, usar2e } from "../app/lib/duasetapas.server.ts";
import { apagarFuncionario, criarFuncionario, linkEquipe, usarLinkEquipe } from "../app/lib/equipe.server.ts";
import { concluirExtra, desistirExtra, extrasDoPedido, listarExtras, pedirExtra, salvarExtra } from "../app/lib/extras.server.ts";
import { hoje } from "../app/lib/financeiro.ts";
import { codigoDo, parte, porcento, quemIndicou, saldoDo, usarCredito } from "../app/lib/indicacoes.server.ts";
import { apagarMarcacao, enviarMarcacoes, marcacoesDo, marcar, resolverMarcacao } from "../app/lib/marcacoes.server.ts";
import { agrupar } from "../app/lib/origens.server.ts";
import { mesesDesde, relatorioDe } from "../app/lib/relatorio.server.ts";
import { respostasPara } from "../app/lib/respostas.server.ts";
import { rotina } from "../app/lib/rotina.server.ts";
import { apagarSite, criarSite, estadoPorChave, siteDoPedido, vigiarSites } from "../app/lib/sites.server.ts";
import { criarBriefing, gravarResponsavel, pegarBriefing } from "../app/lib/store.server.ts";
import { dbConfigFromEnv, migrate } from "../db/migrate.mjs";
import { painelMidiaKest } from "../modelos/painel-midiakest/painel-midiakest.mjs";

test("arquivos: tipo, tamanho e quantidade", () => {
  const a = (name: string, size = 10) => ({ name, size });
  assert.equal(erroArquivos([a("logo.PNG"), a("textos.docx")]), null);
  for (const ruim of [[a("virus.exe")], [a("pagina.html")], [a("sem-extensao")], [a("vazio.pdf", 0)], [a("grande.pdf", ARQUIVO_MAX + 1)], Array.from({ length: 6 }, (_, i) => a(`${i}.png`)), [1, 2, 3].map((i) => a(`${i}.zip`, ARQUIVO_MAX))]) assert.ok(erroArquivos(ruim));
});
test("só imagem de verdade é mostrada como imagem", async () => {
  const png = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#42ff78" } }).png().toBuffer();
  const boa = await prepararArquivo(new File([new Uint8Array(png)], 'minha"logo.png'));
  assert.deepEqual([boa.tipo, boa.nome], ["image/png", "minha_logo.png"]);
  assert.equal((await sharp(boa.mini!).metadata()).width, 560);
  for (const f of [new File(["<script>alert(1)</script>"], "foto.png"), new File(['<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'], "a.svg")]) {
    const r = await prepararArquivo(f);
    assert.deepEqual([r.tipo, r.mini], ["application/octet-stream", null]);
  }
});
test("código do autenticador segue a RFC 6238", () => {
  const s = base32(Buffer.from("12345678901234567890"));
  assert.deepEqual([codigo(s, passoDe(59_000)), codigo(s, passoDe(1_111_111_109_000)), codigo(s, passoDe(2_000_000_000_000))], ["287082", "081804", "279037"]);
  const p = passoDe();
  assert.equal(confere(s, codigo(s, p)), p);
  assert.equal(confere(s, codigo(s, p), p), null); // o mesmo código não entra duas vezes
  assert.equal(confere(s, codigo(s, p - 5)), null);
});
test("a notificação mostra o aviso e só abre páginas do próprio site", async () => {
  const ouve: Record<string, (e: object) => void> = {};
  const abertas: string[] = [];
  let mostrou: [string, { body: string; tag?: string; data: { caminho: string } }] | undefined;
  const self = {
    addEventListener: (n: string, f: (e: object) => void) => (ouve[n] = f),
    location: { origin: "https://mk.test" },
    registration: { showNotification: (...a: NonNullable<typeof mostrou>) => ((mostrou = a), Promise.resolve()) },
    clients: { matchAll: async () => [{ url: "https://mk.test/cliente", focus: () => abertas.push("foco") }], openWindow: (u: string) => abertas.push(u) },
  };
  new Function("self", readFileSync("public/sw.js", "utf8"))(self);
  const manda = (data: object) => ouve.push({ data, waitUntil: () => {} });
  const clica = async (caminho: string) => {
    let p: unknown;
    ouve.notificationclick({ notification: { close: () => {}, data: { caminho } }, waitUntil: (x: unknown) => (p = x) });
    await p;
  };
  manda({ json: () => ({ titulo: "Recado novo", texto: "Oi", caminho: "/admin" }) });
  assert.deepEqual([mostrou![0], mostrou![1].body, mostrou![1].data.caminho], ["Recado novo", "Oi", "/admin"]);
  manda({ json: () => JSON.parse("quebrado") });
  assert.equal(mostrou![0], "Mídia Kest");
  for (const c of ["/cliente", "/cliente/ajuda/3", "//fora.com/x", "https://fora.com"]) await clica(c);
  assert.deepEqual(abertas, ["foco", "https://mk.test/cliente/ajuda/3"]);
});
test("conferência: itens por formato e quem marcou primeiro", () => {
  assert.ok(itensDa(true).some((i) => i.id === "painel") && !itensDa(false).some((i) => i.id === "painel") && itensDa(false).some((i) => i.id === "arquivos"));
  const um = conferirItens({}, ["celular", "nao-existe"], "Bia");
  assert.deepEqual(Object.keys(um), ["celular"]);
  const dois = conferirItens(um, itensDa(true).map((i) => i.id), "Caio");
  assert.deepEqual([dois.celular.por, dois.google.por, faltamNa(dois, true).length, faltamNa(um, true).length], ["Bia", "Caio", 0, itensDa(true).length - 1]);
});
test("origem: junta por anúncio e põe na frente quem mais fechou", () => {
  const o = (utm_source: string, utm_campaign = "") => ({ utm_source, utm_campaign });
  const l = agrupar([{ origem: o("instagram", "a"), fechou: false, recebido: 0 }, { origem: o("instagram", "a"), fechou: false, recebido: 0 }, { origem: o("instagram", "b"), fechou: true, recebido: 5000 }, { origem: {}, fechou: false, recebido: 0 }]);
  assert.equal(l.length, 3);
  assert.deepEqual([l[0].fechados, l[0].recebido, l.reduce((s, x) => s + x.pedidos, 0)], [1, 5000, 4]);
});

test("o site conta só pessoas abrindo páginas, e não perde a conta se o painel falhar", async () => {
  const pedidos: number[] = [];
  let http200 = true;
  const painel = http.createServer((q, r) => {
    pedidos.push(Number(new URL(q.url!, "http://x").searchParams.get("visitas")));
    r.writeHead(http200 ? 200 : 500, { "content-type": "application/json" }).end('{"ligado":true}');
  });
  const url = await ouvir(painel);
  const liga = painelMidiaKest({ url, chave: "mk_x", cada: 40 });
  const site = http.createServer((q, r) =>
    liga(q, r, () => { r.statusCode = q.url === "/erro" ? 404 : 200; r.setHeader("content-type", q.url === "/api" ? "application/json" : "text/html; charset=utf-8"); r.end("ok"); }),
  );
  const base = await ouvir(site);
  const abre = (caminho: string, h: Record<string, string> = {}) =>
    new Promise<void>((ok) => http.get(base + caminho, { headers: { "sec-fetch-mode": "navigate", "sec-fetch-dest": "document", "user-agent": "Mozilla/5.0", ...h } }, (r) => r.resume().on("end", ok)));
  http200 = false;
  await abre("/");
  await abre("/contato");
  for (const [c, h] of [["/erro", {}], ["/api", {}], ["/", { "user-agent": "Googlebot/2.1" }], ["/", { "sec-purpose": "prefetch" }], ["/", { "sec-fetch-dest": "iframe" }]] as const) await abre(c, h);
  const espera = async (f: () => boolean) => {
    for (let i = 0; i < 100 && !f(); i++) await new Promise((r) => setTimeout(r, 20));
  };
  await espera(() => pedidos.filter((x) => x === 2).length >= 2); // o painel falhou: manda de novo
  http200 = true;
  await espera(() => pedidos.at(-1) === 0 && pedidos.includes(2));
  assert.deepEqual([pedidos.at(-1), Math.max(...pedidos)], [0, 2]);
  painel.close();
  site.close();
});

const temBanco = process.env.DB_NAME?.endsWith("_teste") && process.env.SESSION_SECRET;
const comBanco = { skip: temBanco ? false : "sem banco de teste" };
let n = 0;
const unico = () => `id${Date.now()}${n++}@x.com`;
const ouvir = (s: http.Server) => new Promise<string>((ok) => s.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)));
const status = async (p: Promise<unknown>) => p.then(() => 200, (e) => (e instanceof Response ? e.status : Promise.reject(e)));
const com = (cookie: string, caminho = "/admin") => new Request(`http://x${caminho}`, { headers: { Cookie: cookie.split(";")[0] } });

async function pedido(indicadoPor: number | null = null) {
  const c = await criarConta({ nome: "Ana Lima", email: unico(), whatsapp: "", senha: "senha-da-ana" });
  assert.ok("id" in c);
  const { id, protocolo } = await criarBriefing({ tipo: "loja", plano: "gestao", nome: "Ana Lima", empresa: "Doce Ana", email: "a@x.com" }, {}, null, null, indicadoPor);
  await ligarPedido(id, c.id);
  return { id, protocolo, cliente: c.id };
}
async function assinado(indicadoPor: number | null = null) {
  const p = await pedido(indicadoPor);
  await enviarProposta(p.id, { plano: "gestao", escopo: "Loja", prazo: "30 dias", valor: 100_000, mensal: 9_900, validade: hoje() });
  const [x] = await linhas("SELECT id FROM propostas WHERE briefing_id = ?", [p.id]);
  await muda("INSERT INTO contratos (briefing_id, proposta_id, texto, hash, nome, documento, email, ip, navegador, assinado_em) VALUES (?,?,'t',REPEAT('a',64),'Ana','1','a','1','n',UTC_TIMESTAMP())", [p.id, x.id]);
  const { insertId } = await muda("INSERT INTO cobrancas (briefing_id, chave, tipo, descricao, valor, vencimento) VALUES (?,'parcela1','parcela1','1ª',50000,?)", [p.id, hoje()]);
  return { ...p, parcela1: insertId };
}
async function pessoa(funcoes: ("dev" | "financeiro" | "atendimento" | "admin")[]) {
  const email = unico();
  const r = await criarFuncionario({ nome: "Bruno Alves", email, funcoes, extras: [] });
  assert.ok("id" in r);
  return { id: r.id, email, cookie: (await usarLinkEquipe((await linkEquipe(r.id)).split("/").at(-1)!, "senha-do-bruno"))! };
}

if (temBanco) {
  before(async () => {
    await migrate(dbConfigFromEnv()!, () => {});
    process.env.ADMIN_EMAIL = "dono@x.com";
    process.env.ADMIN_PASSWORD_HASH = await hashPassword("senha-do-dono");
    for (const c of ["indicacao", "2e_exigir", "2e_principal"]) await apagarConfig(c);
    await muda("DELETE FROM sites");
    await muda("DELETE FROM aparelhos");
  });
  after(async () => {
    for (const c of ["indicacao", "2e_exigir", "2e_principal"]) await apagarConfig(c);
    await db().end();
  });
}

test("a migração pode rodar de novo", comBanco, async () => {
  await muda("DELETE FROM schema_migrations WHERE version LIKE '009%'");
  assert.deepEqual(await migrate(dbConfigFromEnv()!, () => {}), ["009_ideias"]);
  assert.equal((await linhas("SELECT COUNT(*) AS n FROM respostas_prontas"))[0].n, 4);
});

test("recado com arquivos: grava junto, e o arquivo tem dono", comBanco, async () => {
  const p = await pedido();
  assert.equal(await escrever({ briefing: p.id }, "cliente", "", "", [new File(["texto"], "textos.txt")]), null);
  assert.ok(await escrever({ briefing: p.id }, "cliente", "oi", "", [new File(["x"], "a.exe")]));
  const [m, ...resto] = await lerMensagens({ briefing: p.id }, "agencia");
  assert.deepEqual([resto.length, m.texto, m.arquivos.length, m.arquivos[0].nome, m.arquivos[0].imagem], [0, "", 1, "textos.txt", false]);
  const d = await donoDoArquivo(m.arquivos[0].id);
  assert.deepEqual([d!.cliente, d!.briefing, d!.chamado], [p.cliente, p.id, null]);
  assert.equal(await donoDoArquivo(0), null);
});

test("avisos: cada aparelho recebe só o que é da pessoa dele", comBanco, async () => {
  const chegou: string[] = [];
  let resposta = 201;
  const servico = http.createServer((q, r) => {
    chegou.push(q.url!);
    q.resume();
    r.writeHead(resposta).end();
  });
  const url = await ouvir(servico);
  const ap = (nome: string) => {
    const e = createECDH("prime256v1");
    return { endpoint: `${url}/${nome}`, keys: { p256dh: e.generateKeys("base64url"), auth: randomBytes(16).toString("base64url") } };
  };
  const p = await pedido();
  assert.equal(await ligarAparelho({ cliente: p.cliente }, ap("antes")), false); // endereço fora dos serviços oficiais
  process.env.PUSH_TESTE = url;
  const [dev, fin] = [await pessoa(["dev"]), await pessoa(["financeiro"])];
  for (const [d, nome] of [[{ cliente: p.cliente }, "cliente"], [{ funcionario: dev.id }, "dev"], [{ funcionario: fin.id }, "fin"], [{ funcionario: null }, "dono"]] as const) assert.ok(await ligarAparelho(d, ap(nome)));
  const av = { titulo: "Oi", texto: "Teste", caminho: "/" };
  const vai = async (a: Parameters<typeof empurrar>[0]) => ((chegou.length = 0), await empurrar(a, av), [...chegou].sort());
  assert.deepEqual(await vai({ cliente: p.cliente }), ["/cliente"]);
  assert.deepEqual(await vai({ acesso: "desenvolver" }), ["/dev", "/dono"]);
  assert.deepEqual(await vai({ acesso: "financeiro" }), ["/dono", "/fin"]);
  assert.deepEqual(await vai({ acesso: "desenvolver", responsavel: dev.id }), ["/dev"]);
  assert.deepEqual(await vai({ pessoa: 0 }), ["/dono"]);
  await muda("UPDATE funcionarios SET ativo = 0 WHERE id = ?", [dev.id]);
  assert.deepEqual(await vai({ acesso: "desenvolver" }), ["/dono"]);
  resposta = 410; // a pessoa desligou no navegador: o aparelho some
  await vai({ cliente: p.cliente });
  assert.deepEqual(await vai({ cliente: p.cliente }), []);
  // Prazo de hoje, com a vez da agência: um aviso só.
  resposta = 201;
  await gravarResponsavel(p.id, fin.id, hoje());
  chegou.length = 0;
  await rotina();
  await rotina();
  assert.deepEqual(chegou.filter((c) => c === "/fin"), ["/fin"]);
  delete process.env.PUSH_TESTE;
  await muda("DELETE FROM aparelhos");
  servico.close();
});

test("duas etapas: a senha sozinha não entra, e o código vale uma vez", comBanco, async () => {
  const p = await pessoa(["dev"]);
  const s = novoSegredo();
  assert.equal(await ligar2e(p.id, s, "000000") === null || codigo(s, passoDe()) === "000000", true);
  const emergencia = (await ligar2e(p.id, s, codigo(s, passoDe())))!;
  assert.equal(emergencia.length, 8);
  assert.ok(!(await linhas("SELECT duas_etapas FROM funcionarios WHERE id = ?", [p.id]))[0].duas_etapas.includes(s));
  assert.equal(await usar2e(p.id, codigo(s, passoDe())), false); // já usado para ligar
  const r = await login(new Request("http://x/admin/login", { headers: { "x-forwarded-for": "10.9.9.9" } }), p.email, "senha-do-bruno");
  assert.ok(r.ok && r.codigo);
  assert.equal(await quemE(com(r.cookie)), null);
  assert.equal((await confirmarCodigo(com(r.cookie, "/admin/login"), "111111")).ok, false);
  const c = await confirmarCodigo(com(r.cookie, "/admin/login"), emergencia[0].toLowerCase());
  assert.ok(c.ok);
  assert.equal((await quemE(com(c.cookie)))!.id, p.id);
  assert.equal(await usar2e(p.id, emergencia[0]), false);

  // Exigida pela agência: quem não ligou só abre a Conta.
  const q = await pessoa(["dev"]);
  await gravarConfig(EXIGIR, true);
  assert.deepEqual([await status(exigir(com(q.cookie), "pedidos")), await status(exigir(com(q.cookie, "/admin/conta"))), await status(exigir(com(c.cookie), "pedidos"))], [302, 200, 200]);
  await apagarConfig(EXIGIR);
  await desligar2e(p.id);
  assert.equal(await status(exigir(com(q.cookie), "pedidos")), 200);
});

test("comentários no protótipo viram pedido de ajustes", comBanco, async () => {
  const p = await pedido();
  const f = (o: object = {}) => {
    const d = new FormData();
    for (const [k, v] of Object.entries({ caminho: "/contato", seletor: "#topo>h1:nth-of-type(1)", rx: "0.5", ry: "0.25", largura: "390", texto: "Aumentar o telefone", ...o })) d.set(k, String(v));
    return d;
  };
  assert.ok(await marcar(p.id, f())); // ainda não há protótipo para avaliar
  await mudarSituacao(p.id, "feedback", "agencia");
  for (const ruim of [{ texto: " " }, { caminho: "//fora.com" }, { caminho: "https://fora.com" }, { rx: 2 }, { ry: "x" }, { largura: 0 }]) assert.ok(await marcar(p.id, f(ruim)), JSON.stringify(ruim));
  assert.ok("erro" in (await enviarMarcacoes(p.id, "")));
  assert.equal(await marcar(p.id, f()), null);
  assert.equal(await marcar(p.id, f({ texto: "Trocar a foto" })), null);
  assert.equal(await marcar(p.id, f({ texto: "Engano" })), null);
  await apagarMarcacao(p.id, (await marcacoesDo(p.id))[2].id);
  const r = await enviarMarcacoes(p.id, "Obrigada");
  assert.ok("texto" in r && r.texto.includes("2. Trocar a foto") && r.texto.endsWith("Obrigada"));
  assert.deepEqual([(await pegarBriefing(p.id))!.status, (await eventosDe(p.id))[0].texto], ["ajustes", r.texto]);
  assert.ok("erro" in (await enviarMarcacoes(p.id, "")));
  const [m] = await marcacoesDo(p.id);
  await apagarMarcacao(p.id, m.id); // enviado não some
  await resolverMarcacao(p.id, m.id, true);
  assert.deepEqual((await marcacoesDo(p.id)).map((x) => x.feita), [true, false]);
});

test("extras: preço conferido, cobrança única e só depois de pago vira tarefa", comBanco, async () => {
  await muda("DELETE FROM extras");
  await salvarExtra({ id: 0, nome: "Página a mais", descricao: "", valor: 15_000, ativo: true });
  await salvarExtra({ id: 0, nome: "Escondido", descricao: "", valor: 1_000, ativo: false });
  const [e] = await listarExtras(true);
  assert.equal((await listarExtras(true)).length, 1);
  assert.ok("erro" in (await pedirExtra((await pedido()).id, e.id, e.valor, "", "a".repeat(16)))); // sem termo assinado
  const p = await assinado();
  assert.ok("erro" in (await pedirExtra(p.id, e.id, 1, "", "a".repeat(16))));
  const r = await pedirExtra(p.id, e.id, e.valor, "Sobre nós", "b".repeat(16));
  assert.ok("cobrancaId" in r);
  assert.ok("erro" in (await pedirExtra(p.id, e.id, e.valor, "", "b".repeat(16)))); // dois cliques
  const [x] = await extrasDoPedido(p.id);
  assert.equal(await concluirExtra(p.id, x.id), false);
  await confirmarPagamento(r.cobrancaId, p.id, "Pix");
  assert.equal(await desistirExtra(p.id, x.id), false);
  assert.deepEqual([await concluirExtra(p.id, x.id), await concluirExtra(p.id, x.id)], [true, false]);
  const s = await pedirExtra(p.id, e.id, e.valor, "", "c".repeat(16));
  assert.ok("cobrancaId" in s);
  assert.equal(await desistirExtra(p.id, (await extrasDoPedido(p.id))[0].id), true);
  assert.equal((await extrasDoPedido(p.id)).length, 1);
});

test("indicação: crédito na primeira parcela, uma vez, e volta se a cobrança for cancelada", comBanco, async () => {
  const quem = await assinado();
  const cod = await codigoDo(quem.cliente);
  assert.equal(await codigoDo(quem.cliente), cod);
  assert.equal(await quemIndicou(cod, null, "novo@x.com"), null); // desligada
  await gravarConfig("indicacao", { ativo: true, creditoPct: 8, descontoPct: 5, teto: 30_000 });
  const [{ email }] = await linhas("SELECT email FROM clientes WHERE id = ?", [quem.cliente]);
  assert.deepEqual([await quemIndicou(cod, null, "novo@x.com"), await quemIndicou(cod, quem.cliente, "novo@x.com"), await quemIndicou(cod, null, email), await quemIndicou("AAAAAAAA", null, "n@x.com")], [quem.cliente, null, null, null]);
  const novo = await assinado(quem.cliente);
  // O desconto sai sozinho da proposta; o crédito conta sobre o valor cheio.
  assert.deepEqual(Object.values((await linhas("SELECT valor, desconto FROM propostas WHERE briefing_id = ?", [novo.id]))[0]), [95_000, 5_000]);
  assert.equal(await saldoDo(quem.cliente), 0);
  await confirmarPagamento(novo.parcela1, novo.id, "Pix");
  await reabrirCobranca(novo.parcela1, novo.id);
  await confirmarPagamento(novo.parcela1, novo.id, "Pix");
  assert.equal(await saldoDo(quem.cliente), 8_000);
  assert.deepEqual(await usarCredito(quem.parcela1, quem.id), { abatido: 8_000, quitou: false });
  assert.deepEqual([(await cobrancasDoPedido(quem.id))[0].valor, await saldoDo(quem.cliente)], [42_000, 0]);
  assert.ok("erro" in (await usarCredito(quem.parcela1, quem.id)));
  await cancelarCobranca(quem.parcela1, quem.id);
  assert.equal(await saldoDo(quem.cliente), 8_000);
});

test("indicação: porcentagem com teto", () => {
  assert.deepEqual([parte(100_000, 10, 30_000), parte(600_000, 10, 30_000), parte(99_999, 10, 0), parte(100_000, 0, 30_000)], [10_000, 30_000, 9_999, 0]);
  assert.deepEqual([porcento(10, 30_000, " de desconto"), porcento(7.5, 0)].map((t) => t.replace(/\s/g, " ")), ["10% de desconto, até R$ 300", "7,5%"]);
});

test("chamado: nota interna não chega ao cliente, passagem e avaliação", comBanco, async () => {
  const p = await pedido();
  const c = await abrirChamado(p.cliente, "Botão parado", "Não abre", p.id);
  assert.ok("id" in c);
  const f = await pessoa(["dev"]);
  await anotarChamado(c.id, "Bia", "Cliente difícil");
  await passarChamado(c.id, f.id);
  assert.ok(!JSON.stringify(await lerMensagens({ chamado: c.id }, "cliente")).includes("difícil"));
  assert.deepEqual([(await notasDo(c.id)).length, (await pendencias(f.id)).meus], [1, 1]);
  assert.equal(await avaliarChamado(c.id, 5, ""), false); // ainda aberto
  await mudarChamado(c.id, "resolvido");
  assert.deepEqual([await avaliarChamado(c.id, 6, ""), await avaliarChamado(c.id, 4, "Rápido"), await avaliarChamado(c.id, 1, "")], [false, true, false]);
  await apagarFuncionario(f.id);
  const h = (await chamado(c.id))!;
  assert.deepEqual([h.nota, h.notaTexto, h.responsavel], [4, "Rápido", null]);
  assert.ok((await respostasPara({ nome: "Ana Lima", empresa: "", protocolo: "" })).every((r) => !r.texto.includes("{") && r.texto.includes("Ana!")));
});

test("depoimento só aparece com autorização e publicação", comBanco, async () => {
  const p = await pedido();
  const d = { nome: "Ana", negocio: "Doce Ana", texto: `Ótimo ${p.id}` };
  const aparece = async () => (await depoimentosPublicos()).some((x) => x.texto === d.texto);
  await gravarDepoimento(p.id, { ...d, autoriza: false });
  assert.equal(await publicarDepoimento(p.id, true), false);
  await gravarDepoimento(p.id, { ...d, autoriza: true });
  assert.equal(await aparece(), false);
  await publicarDepoimento(p.id, true);
  assert.equal(await aparece(), true);
  await retirarDepoimento(p.id);
  assert.equal(await aparece(), false);
});

test("vigia e relatório: duas falhas são uma queda, e as visitas somam", comBanco, async () => {
  let codigoHttp = 500;
  const alvo = http.createServer((_q, r) => r.writeHead(codigoHttp).end());
  const url = await ouvir(alvo);
  const p = await pedido();
  const s = (await criarSite({ briefingId: p.id, nome: "Doce Ana", endereco: url }))!;
  const caiu = async () => Boolean((await siteDoPedido(p.id))!.caiuEm);
  await vigiarSites();
  assert.equal(await caiu(), false);
  await vigiarSites();
  assert.equal(await caiu(), true);
  codigoHttp = 200;
  await vigiarSites();
  await vigiarSites();
  assert.equal(await caiu(), false);
  for (const v of [3, 4, -1, 1.5, 1e9, NaN]) await estadoPorChave(s.chave, v);
  const r = await relatorioDe({ id: s.id, nome: "Doce Ana", briefingId: p.id }, hoje().slice(0, 7));
  assert.deepEqual([r.visitas, r.noAr], [7, 50]);
  assert.deepEqual(mesesDesde(new Date().toISOString()).length, 1);
  await apagarSite(s.id);
  alvo.close();
});
