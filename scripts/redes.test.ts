// Gerador de posts do Instagram (/admin/redes): campos, limites e a arte de cada tipo e formato.
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { ajusta, gerarImagens } from "../app/redes/arte.server.ts";
import { prepararFoto, textoBom } from "../app/redes/posts.server.ts";
import { falta, FORMATOS_DO, limparCampos, nomeArquivo, padrao, TIPO_IDS } from "../app/redes/tipos.ts";

const dep = [{ id: 7, nome: "Ana", negocio: "Doces da Ana", texto: "Atendimento ótimo e o site ficou lindo." }];

test("campos de partida valem para todo tipo e passam na limpeza", () => {
  for (const t of TIPO_IDS) {
    const c = padrao(t, "", dep);
    assert.deepEqual(limparCampos(c, dep), c, t);
    assert.equal(falta(c), "", t);
  }
});

test("limpeza recusa tipo, formato e referência que não existem e corta o que passa do limite", () => {
  const c = padrao("trabalho", "vibecoin", dep);
  assert.equal(limparCampos({ ...c, tipo: "outro" }, dep), null);
  assert.equal(limparCampos({ ...c, formato: "reels" }, dep), null);
  assert.equal(limparCampos({ ...c, ref: "nao-existe" }, dep), null);
  assert.equal(limparCampos({ ...padrao("depoimento", "7", dep), ref: "8" }, dep), null);
  assert.equal(limparCampos({ ...padrao("meme", "", dep), ref: "x" }, dep), null);
  const l = limparCampos({ ...c, titulo: "a".repeat(500), itens: ["  um ", "", "dois", "3", "4", "5", "6"] }, dep)!;
  assert.equal(l.titulo.length, 70);
  assert.deepEqual(l.itens, ["um", "dois", "3", "4", "5"]);
});

test("todo post tem imagem, e a escolha estranha vira a arte da marca", () => {
  for (const t of TIPO_IDS) assert.ok(padrao(t, "", dep).imagem, t);
  assert.equal(limparCampos({ ...padrao("meme", "", dep), imagem: "../../x" }, dep)!.imagem, "marca");
});

test("depoimento longo é encurtado na palavra", () => {
  const c = padrao("depoimento", "7", [{ ...dep[0], texto: "palavra ".repeat(100) }]);
  assert.ok(c.texto.length <= 320 && c.texto.endsWith("palavra…"));
});

test("foto enviada entra na arte; arquivo que não é imagem é recusado", async () => {
  const foto = await prepararFoto(await sharp({ create: { width: 3000, height: 900, channels: 4, background: "#f00" } }).png().toBuffer());
  assert.equal((await sharp(foto!).metadata()).width, 1600);
  assert.equal(await prepararFoto(Buffer.from("nada")), null);
  const c = { ...padrao("meme", "", dep), imagem: "envio" };
  assert.equal((await gerarImagens(c, { foto })).length, 1);
  await assert.rejects(gerarImagens(c));
});

test("sugestão da IA que seria cortada ou veio sem acento é recusada", () => {
  const o = { selo: "", titulo: "Curto", texto: "Também curto", itens: [], legenda: "Você precisa de um site." };
  assert.equal(textoBom("meme", o), true);
  assert.equal(textoBom("meme", { ...o, titulo: "a".repeat(71) }), false);
  assert.equal(textoBom("dica", { ...o, itens: ["a".repeat(91)] }), false);
  assert.equal(textoBom("meme", { ...o, legenda: "Ter o próprio site ajuda quem compra de voce." }), false);
  assert.equal(textoBom("meme", { ...o, legenda: "Até você já pode ter um site. #negocios #paginas" }), true);
});

test("nome do arquivo sem acento nem espaço", () => {
  assert.equal(nomeArquivo({ ...padrao("trabalho", "karate-paramoti", dep) }, 2), "midiakest-trabalho-karate-paramoti-2.jpg");
});

test("letra diminui até caber", () => {
  assert.equal(ajusta("curto", 100, 40, 900, 2), 100);
  assert.ok(ajusta("x".repeat(200), 100, 40, 900, 2) < 100);
  assert.equal(ajusta("x".repeat(5000), 100, 40, 900, 2), 40);
});

test("arte de cada tipo e formato sai em JPEG no tamanho certo", { timeout: 60_000 }, async () => {
  for (const t of TIPO_IDS) {
    for (const formato of FORMATOS_DO[t]) {
      const c = { ...padrao(t, "", dep), formato };
      const imgs = await gerarImagens(c, { negocio: "Doces da Ana" });
      const esperado = formato === "carrossel" ? (t === "dica" ? c.itens.length + 2 : 4) : 1;
      assert.equal(imgs.length, esperado, `${t} ${formato}`);
      const m = await sharp(imgs[0]).metadata();
      assert.deepEqual([m.format, m.width, m.height], ["jpeg", 1080, formato === "story" ? 1920 : 1350], `${t} ${formato}`);
    }
  }
});
