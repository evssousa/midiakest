// Assistente de ajuda: busca, dados pessoais, conferência da IA e passagem para uma pessoa.
// A parte com banco só roda em banco terminado em "_teste" (ver cliente.test.ts). A IA é sempre simulada.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { buscar, comPergunta, inventou, lerRegras, mascarar, PAGINAS, prontas, respostaSimples, textoAjuda } from "../app/lib/ajuda.ts";
import { caminhoConversa, conversaEmTexto, estadoAssistente, gravarAjustes, idDaConversa, limparDescanso, perguntar, perguntarIA, resumoAssistente, tirarDaLista } from "../app/lib/assistente.server.ts";
import { criarConta } from "../app/lib/cliente.server.ts";
import { abrirChamado, abrirChamadoVisitante, apagarChamadoVisitante, assuntoDe, chamado, chamadoDoCliente, chamadoDoVisitante, todosChamados } from "../app/lib/conversa.server.ts";
import { db, linhas, muda } from "../app/lib/db.server.ts";
import { dbConfigFromEnv, migrate } from "../db/migrate.mjs";

test("acha a resposta pronta com as palavras da pessoa", () => {
  const casos: [string, RegExp][] = [
    ["quanto custa um site?", /Quanto custa/],
    ["qual o valor de um site", /Quanto custa/],
    ["qual o preço", /Quanto custa/],
    ["quanto tempo demora pra ficar pronto", /quanto tempo/],
    ["qual o prazo de entrega?", /quanto tempo/],
    ["esqueci minha senha", /Esqueci/],
    ["não consigo entrar na minha conta", /Esqueci|crio a minha conta/],
    ["como eu pago?", /pago uma parcela|funciona o pagamento/],
    ["aceita cartão de crédito?", /cartão/],
    ["posso pagar no boleto", /cartão/],
    ["já paguei e não confirmou", /Já paguei/],
    ["meu site caiu", /com problema/],
    ["o site não abre, deu erro", /com problema/],
    ["emitem nota fiscal?", /nota fiscal/],
    ["vocês dão nota?", /nota fiscal/],
    ["se eu atrasar a mensalidade o site sai do ar?", /atrasar/],
    ["esqueci de pagar, minha mensalidade está atrasada", /atrasar/],
    ["se eu parar de pagar o site sai do ar?", /atrasar/],
    ["tem multa se atrasar a mensalidade?", /atrasar a mensalidade/],
    ["e se eu atrasar a segunda parcela?", /atrasar uma parcela/],
    ["como funciona o contrato?", /contrato/],
    ["meu site está fora do ar", /com problema/],
    ["quero cancelar", /cancelo/],
    ["onde vocês ficam", /Onde/],
    ["tem whatsapp?", /WhatsApp/],
    ["o domínio fica no meu nome?", /domínio é meu/],
    ["diferença entre site entregue e site cuidado", /diferença/],
    ["quero ver exemplos de trabalhos", /trabalhos/],
    ["como acompanho meu pedido", /acompanho/],
    ["não tenho logo", /logo/],
    ["vocês fazem os anúncios?", /anúncios/],
    ["quem cadastra os produtos da loja?", /cadastra os produtos/],
  ];
  const erradas = casos.map(([p, r]) => [p, buscar(p, prontas())?.q ?? "(nada)", r] as const).filter(([, q, r]) => !r.test(q));
  assert.deepEqual(erradas, []);
});

test("não responde outra coisa quando não sabe", () => {
  const passou = ["qual a capital da França?", "me conta uma piada", "quem ganhou o jogo ontem?", "vocês vendem celular usado?", "receita de bolo", "???"].map((p) => [p, buscar(p, prontas())?.q]).filter(([, q]) => q);
  assert.deepEqual(passou, []);
});

test("a resposta pronta diz a qual pergunta responde", () => {
  const p = { q: "Vocês emitem nota fiscal?", a: "Sim." };
  assert.equal(comPergunta("emite nota?", p), 'Sobre "Vocês emitem nota fiscal?"\nSim.');
  assert.equal(comPergunta("voces emitem nota fiscal", p), "Sim.");
  assert.equal(comPergunta("nota", { q: "Emitimos nota.", a: "Emitimos nota." }), "Emitimos nota.");
});

test("as regras do dono valem mais, e o orçamento só aparece ligado", () => {
  const regras = "Vocês emitem nota fiscal?\r\nSim, em todos os projetos.\n\n\nQuanto custa um site?\nA partir de R$ 900.";
  assert.equal(lerRegras(regras).length, 2);
  assert.equal(buscar("emite nota fiscal?", prontas(regras))!.a, "Sim, em todos os projetos.");
  assert.equal(buscar("minha mensalidade está atrasada, e agora?", prontas("E se a mensalidade atrasar?\nFale com a gente."))!.a, "Fale com a gente.");
  assert.match(buscar("quanto custa um site", prontas(regras))!.a, /R\$ 900/);
  assert.equal(prontas(regras).filter((p) => p.q === "Vocês emitem nota fiscal?").length, 1);
  assert.ok(!textoAjuda(regras).includes("Não emitimos") && textoAjuda().includes("Não emitimos"));
  assert.ok(!textoAjuda().includes("o site calcula o orçamento"));
  assert.equal(buscar("dá para simular o preço?", prontas("", true))!.link, "/briefing");
  for (const p of prontas("", true)) if (p.link) assert.ok(PAGINAS[p.link], p.link);
});

test("tira dados pessoais da pergunta", () => {
  for (const s of ["ana.silva+x@gmail.com.br", "(85) 98888-7777", "85988887777", "+55 85 9 8888 7777", "529.982.247-25", "52998224725", "11.222.333/0001-81", "12.ABC.345/01DE-35", "123e4567-e12b-12d1-a456-426655440000", "MKABC234", "https://x.com/cliente/senha/abcDEF", "/conversa/12-abc"]) {
    const m = mascarar(`meu dado é ${s}, pode ver?`);
    assert.ok(!m.includes(s), m);
    assert.match(m, /^meu dado é \[.+\],? pode ver\?$/, m);
  }
  for (const s of ["quero 3 páginas e 120 produtos", "tenho R$ 1.500,00 para gastar", "é em 2026 ou 2027?"]) assert.equal(mascarar(s), s);
});

test("descarta resposta que inventa valor, prazo ou endereço", () => {
  const base = textoAjuda();
  for (const s of ["Custa R$ 500.", "Fica em 1.500 reais.", "Fica pronto em 10 dias.", "Leva duas semanas.", "Damos 20% de desconto.", "Dá para pagar em 12x.", "Parcelamos em 6 vezes.", "Veja https://mal.com", "Escreva para a@b.com", "Custa 2 mil."]) assert.ok(inventou(s, base), s);
  for (const s of ["O pagamento é 50% para começar e 50% na aprovação.", "O link vale por 7 dias.", "Você tem até 5 dias corridos para pagar.", "A multa é de 2% e o site volta em até 24 horas.", "São cinco etapas.", "O prazo vai escrito na proposta.", "Na área do cliente, abra o Financeiro."]) assert.ok(!inventou(s, base), s);
  assert.ok(!inventou("Custa a partir de R$ 900.", textoAjuda("Quanto custa?\nA partir de R$ 900.")));
});

test("cumprimento e pedido de atendente não gastam IA", () => {
  assert.ok(respostaSimples("Oi!") && respostaSimples("Boa tarde") && respostaSimples("ok, obrigado"));
  for (const s of ["quero falar com uma pessoa", "Preciso falar com um atendente agora", "humano"]) assert.equal(respostaSimples(s)?.pessoa, true, s);
  for (const s of ["quanto custa?", "a pessoa que visita o site consegue comprar?"]) assert.equal(respostaSimples(s), null, s);
});

// ───────────── IA simulada ─────────────

const real = globalThis.fetch;
type Pedido = { modelo: string; corpo: any; chave: string | null };
/** Cada item é a resposta de uma chamada, na ordem. */
function falsa(respostas: (object | number)[], pedidos: Pedido[] = []): typeof fetch {
  return (async (url: string, o: RequestInit) => {
    pedidos.push({ modelo: /models\/([^:]+)/.exec(url)![1], corpo: JSON.parse(o.body as string), chave: new Headers(o.headers).get("x-goog-api-key") });
    const r = respostas.shift() ?? 500;
    return typeof r === "number" ? new Response(JSON.stringify({ error: { message: "PerDay" } }), { status: r }) : Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "pensando", thought: true }, { text: JSON.stringify(r) }] } }] });
  }) as unknown as typeof fetch;
}

test("troca de modelo quando a cota acaba e não insiste nele", async () => {
  process.env.GEMINI_API_KEY = "chave-falsa";
  limparDescanso();
  const p: Pedido[] = [];
  globalThis.fetch = falsa([429, { sabe: true, resposta: " Oi ", link: "/planos" }, { sabe: true, resposta: "De novo", link: "nenhum" }], p);
  assert.deepEqual(await perguntarIA("base", ["/planos"], [{ autor: "pessoa", texto: "a" }, { autor: "robo", texto: "b" }], "c"), { sabe: true, resposta: "Oi", link: "/planos" });
  await perguntarIA("base", ["/planos"], [], "d");
  assert.equal(p[1].modelo, p[2].modelo);
  assert.notEqual(p[0].modelo, p[1].modelo);
  assert.deepEqual(p[0].corpo.contents.map((c: any) => c.role), ["user", "model", "user"]);
  assert.equal(p[0].chave, "chave-falsa");
  limparDescanso();
  globalThis.fetch = falsa([500, 503, 404]);
  assert.equal(await perguntarIA("base", [], [], "x"), null);
  delete process.env.GEMINI_API_KEY;
  assert.equal(await perguntarIA("base", [], [], "x"), null);
  globalThis.fetch = real;
});

// ───────────── Com banco ─────────────

const temBanco = process.env.DB_NAME?.endsWith("_teste") && process.env.SESSION_SECRET;
const comBanco = { skip: temBanco ? false : "sem banco de teste" };
if (temBanco) {
  before(async () => {
    await migrate(dbConfigFromEnv()!, () => {});
    for (const t of ["assistente_mensagens", "chamados", "clientes"]) await muda(`DELETE FROM ${t}`);
    await muda("DELETE FROM configuracoes WHERE chave IN ('assistente', 'precos')");
  });
  after(async () => {
    globalThis.fetch = real;
    await db().end();
  });
}
const req = (cookie = "") => new Request("http://x/assistente", { headers: cookie ? { Cookie: cookie.split(";")[0] } : {} });

test("a conversa é de quem tem o código, e sem IA usa as respostas prontas", comBanco, async () => {
  const a = await perguntar(req(), "Esqueci minha senha, sou ana@x.com");
  assert.ok("fala" in a && a.cookie);
  assert.equal(a.fala.fonte, "pronta");
  assert.equal(a.fala.link, "/cliente/senha");
  const b = await perguntar(req(a.cookie), "qual a capital da França?");
  assert.ok("fala" in b && !b.cookie);
  assert.equal(b.fala.fonte, "nenhuma");
  assert.equal((await estadoAssistente(req(a.cookie))).falas.length, 4);
  assert.equal((await estadoAssistente(req())).falas.length, 0);
  assert.equal((await estadoAssistente(req("__midiakest_conversa=" + "A".repeat(32)))).falas.length, 0);
  const t = (await conversaEmTexto(req(a.cookie)))!;
  assert.match(t, /Pessoa: Esqueci minha senha, sou \[e-mail\]/);
  assert.equal((await linhas("SELECT COUNT(*) AS n FROM assistente_mensagens WHERE texto LIKE '%ana@x.com%'"))[0].n, 0);
  const r = await resumoAssistente();
  assert.deepEqual([r.total, r.nenhuma, r.semResposta[0].pergunta], [2, 1, "qual a capital da França?"]);
  await tirarDaLista("qual a capital da França?");
  assert.equal((await resumoAssistente()).semResposta.some((x) => x.pergunta === "qual a capital da França?"), false);
  for (const s of ["", "   ", "x".repeat(501)]) assert.ok("erro" in (await perguntar(req(a.cookie), s)));
});

test("com IA: usa a resposta boa, descarta a inventada e respeita o botão de desligar", comBanco, async () => {
  process.env.GEMINI_API_KEY = "chave-falsa";
  limparDescanso();
  const p: Pedido[] = [];
  globalThis.fetch = falsa([{ sabe: true, resposta: "Sim, a gente faz.", link: "/simular" }, { sabe: true, resposta: "Custa R$ 10.", link: "nenhum" }, { sabe: false, resposta: "", link: "nenhum" }], p);
  const a = await perguntar(req(), "vocês fazem cardápio? meu zap é 85988887777");
  assert.ok("fala" in a);
  // A simulação só existe dentro do briefing: o link para a prévia é recusado.
  assert.deepEqual(a.fala, { autor: "robo", texto: "Sim, a gente faz.", fonte: "ia", link: undefined });
  assert.ok(!JSON.stringify(p[0].corpo).includes("85988887777"));
  const b = await perguntar(req(a.cookie), "quanto custa um site?");
  assert.ok("fala" in b && b.fala.fonte === "pronta" && !b.fala.texto.includes("R$"));
  assert.equal(p[1].corpo.contents.length, 3);
  const c = await perguntar(req(a.cookie), "qual o sentido da vida?");
  assert.ok("fala" in c && c.fala.fonte === "nenhuma");
  await gravarAjustes({ ia: false, regras: "Fazem cardápio digital?\nFazemos." });
  const d = await perguntar(req(a.cookie), "fazem cardápio digital?");
  assert.ok("fala" in d && d.fala.texto === "Fazemos." && d.fala.fonte === "pronta");
  assert.equal(p.length, 3);
  delete process.env.GEMINI_API_KEY;
  globalThis.fetch = real;
});

test("limite por conversa", comBanco, async () => {
  const a = await perguntar(req(), "oi");
  assert.ok("fala" in a);
  const [{ conversa }] = await linhas("SELECT conversa FROM assistente_mensagens ORDER BY id DESC LIMIT 1");
  for (let i = 0; i < 39; i++) await muda("INSERT INTO assistente_mensagens (conversa, autor, texto, criado_em) VALUES (?, 'pessoa', 'x', UTC_TIMESTAMP())", [conversa]);
  const r = await perguntar(req(a.cookie), "oi");
  assert.ok("erro" in r && r.status === 429);
});

test("quem não tem conta fala com a agência por um endereço secreto", comBanco, async () => {
  for (const v of [{ nome: "", email: "a@x.com", texto: "oi" }, { nome: "Ana", email: "a@x", texto: "oi" }, { nome: "Ana", email: "a@x.com", texto: " " }]) assert.ok("erro" in (await abrirChamadoVisitante({ ...v, conversa: null })));
  const v = await abrirChamadoVisitante({ nome: "Ana", email: "A@x.com", texto: "Quero saber sobre parceria", conversa: "Pessoa: oi" });
  assert.ok("id" in v);
  const token = caminhoConversa(v.id).split("/").at(-1)!;
  assert.equal(idDaConversa(token), v.id);
  for (const t of [`${v.id + 1}${token.slice(String(v.id).length)}`, `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`, String(v.id), "", `${token}x`]) assert.equal(idDaConversa(t), null, t);
  const h = (await chamadoDoVisitante(v.id))!;
  assert.deepEqual([h.cliente, h.email, h.clienteId, h.conversa, h.assunto], ["Ana", "a@x.com", null, "Pessoa: oi", "Quero saber sobre parceria"]);
  assert.ok((await todosChamados()).some((x) => x.id === v.id));

  // O chamado de um cliente não abre pelo endereço secreto, não é apagado por engano, e o do visitante não aparece para o cliente.
  const c = await criarConta({ nome: "Bia", email: "bia-assistente@x.com", whatsapp: "", senha: "senha-da-bia" });
  assert.ok("id" in c);
  const k = await abrirChamado(c.id, "Ajuda", "Texto", null);
  assert.ok("id" in k);
  assert.equal(await chamadoDoVisitante(k.id), undefined);
  assert.equal(await chamadoDoCliente(v.id, c.id), undefined);
  await apagarChamadoVisitante(k.id);
  assert.equal((await chamado(k.id))!.cliente, "Bia");
  await apagarChamadoVisitante(v.id);
  assert.equal(await chamado(v.id), undefined);
});

test("assunto tirado da mensagem", () => {
  assert.equal(assuntoDe("  Oi,\n tudo bem? "), "Oi, tudo bem?");
  assert.ok(assuntoDe("palavra ".repeat(40)).length <= 73);
});

test("migração 005 pode rodar duas vezes", comBanco, async () => {
  await muda("DELETE FROM schema_migrations WHERE version LIKE '005%'");
  assert.deepEqual(await migrate(dbConfigFromEnv()!, () => {}), ["005_assistente"]);
});
