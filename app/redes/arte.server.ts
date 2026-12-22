// Arte dos posts no visual "Corte" (escolhido em 2026-12-22): preto com o rasgo verde no ângulo da logo (40,8°).
// Elementos → satori → SVG → sharp → JPEG. Sem navegador e sem JSX (dá para testar direto no Node).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import satori from "satori";
import sharp from "sharp";
import { MARCA_A, MARCA_B } from "../lib/marca.ts";
import { PROJETOS, SITE } from "../lib/site.ts";
import { FORMATOS, type Campos } from "./tipos.ts";

export const VERDE = "#62ce71";
export const PRETO = "#0a0d0b";
export const NEVOA = "#b4c0b8";
const W = 1080;
/** tan(40,8°): a cada 1 px para a direita, o corte sobe 0,863 px. */
export const K = Math.tan((40.8 * Math.PI) / 180);
export const MARGEM = 80;
const DOMINIO = SITE.url.replace(/^https?:\/\//, "");

export type No = { type: string; props: Record<string, unknown> } | string;
export const h = (type: string, style: Record<string, unknown>, ...filhos: No[]): No => ({ type, props: { style: { display: "flex", ...style }, children: filhos.length === 1 ? filhos[0] : filhos } });
const img = (src: string, style: Record<string, unknown>): No => ({ type: "img", props: { src, style } });
export const svg = (s: string) => `data:image/svg+xml;base64,${Buffer.from(s).toString("base64")}`;

// ───────────── Peças ─────────────

/** Fundo preto com o verde abaixo do corte. `y0`: altura do corte na borda esquerda (pode passar da imagem). */
const fundo = (alt: number, y0: number): No =>
  img(svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${alt}"><rect width="${W}" height="${alt}" fill="${PRETO}"/><polygon fill="${VERDE}" points="0,${y0} ${W},${y0 - W * K} ${W},${alt} 0,${alt}"/></svg>`), {
    position: "absolute",
    left: 0,
    top: 0,
    width: W,
    height: alt,
  });

/** Largura livre no preto, a partir da margem, até o corte, numa altura y. */
const livre = (y0: number, y: number) => Math.max(360, Math.min(W - 2 * MARGEM, (y0 - y) / K - MARGEM - 24));

/** Maior tamanho de letra (de `max` a `min`) em que o texto cabe em `linhas` linhas de `largura`. Estimativa pela média das letras. */
export function ajusta(texto: string, max: number, min: number, largura: number, linhas: number, media = 0.52) {
  for (let px = max; px > min; px -= 2) if (Math.ceil((texto.length * media * px) / largura) <= linhas) return px;
  return min;
}

export const logo = (sobre: "preto" | "verde", w: number): No =>
  img(
    svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 4 480 350"><polygon fill="${sobre === "verde" ? PRETO : VERDE}" points="${MARCA_A}"/><polygon fill="${sobre === "verde" ? PRETO : "#fff"}" points="${MARCA_B}"/></svg>`),
    { width: w, height: Math.round((w * 350) / 480) },
  );

export const rodape = (sobre: "preto" | "verde", baixo: number, extra?: No): No =>
  h(
    "div",
    { position: "absolute", left: MARGEM, right: MARGEM, bottom: baixo, alignItems: "center", justifyContent: "space-between" },
    h("div", { alignItems: "center" }, logo(sobre, 92), h("div", { fontSize: 32, fontWeight: 700, color: sobre === "verde" ? PRETO : "#fff", marginLeft: 18 }, DOMINIO)),
    extra ?? h("div", {}),
  );

/** A fonte não tem a seta: vai desenhada. */
const seta = (): No => img(svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 24"><path d="M2 12h40M32 3l10 9-10 9" fill="none" stroke="${PRETO}" stroke-width="4"/></svg>`), { width: 48, height: 24, marginLeft: 16 });

export const selo = (t: string, cor = VERDE): No => h("div", { fontSize: 30, fontWeight: 500, color: cor, letterSpacing: 4, textTransform: "uppercase" }, t);

const moldura = (src: string, x: number, y: number, w: number, alt: number): No =>
  h(
    "div",
    { position: "absolute", left: x, top: y, width: w, height: alt, borderRadius: 18, overflow: "hidden", border: `10px solid ${PRETO}`, boxShadow: "0 30px 80px rgba(0,0,0,0.45)", background: PRETO },
    img(src, { width: w - 20, height: alt - 20, objectFit: "cover", objectPosition: "top" }),
  );

/** Recorte da imagem do portfólio (1000 px de largura) a partir de `topo`, no tamanho da moldura. */
async function recorte(id: string, topo: number, w: number, alt: number) {
  const p = PROJETOS.find((x) => x.id === id);
  if (!p) throw new Error("projeto não encontrado");
  const altura = Math.min(p.h, Math.round((1000 * (alt - 20)) / (w - 20)));
  const y = Math.max(0, Math.min(topo, p.h - altura));
  const jpg = await sharp(join(process.cwd(), "public", "portfolio", `${p.id}.webp`))
    .extract({ left: 0, top: y, width: 1000, height: altura })
    .resize(w - 20)
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
  return `data:image/jpeg;base64,${jpg.toString("base64")}`;
}
/** O que muda de post para post além dos campos. */
export interface Extra {
  negocio?: string;
  /** A foto enviada, quando `imagem` é "envio". */
  foto?: Buffer | null;
}

/** Arte da marca: as duas metades da logo, grandes, saindo da moldura. */
const arteMarca = (w: number, alt: number) => {
  const l = Math.max(w * 1.05, alt * 1.45);
  const a = (l * 350) / 480;
  return svg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${alt}" viewBox="0 0 ${w} ${alt}"><rect width="${w}" height="${alt}" fill="#e8f7ea"/><svg x="${(w - l) / 2}" y="${(alt - a) / 2}" width="${l}" height="${a}" viewBox="6 4 480 350"><polygon fill="${VERDE}" points="${MARCA_A}"/><polygon fill="${PRETO}" points="${MARCA_B}"/></svg></svg>`,
  );
};

/** A imagem do post no tamanho da moldura. `parte`: de 0 (topo) a 1 (fim) da tela do site, para variar entre os slides. */
export async function figura(c: Campos, x: Extra, w: number, alt: number, parte = 0) {
  if (c.imagem === "marca") return arteMarca(w - 20, alt - 20);
  if (c.imagem === "envio") {
    if (!x.foto) throw new Error("falta a foto");
    const jpg = await sharp(x.foto).resize(w - 20, alt - 20, { fit: "cover", position: "attention" }).jpeg({ quality: 88 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  }
  return recorte(c.imagem, Math.round(parte * Math.max(0, alturaDo(c.imagem) - (1000 * (alt - 20)) / (w - 20))), w, alt);
}
export const alturaDo = (id: string) => PROJETOS.find((x) => x.id === id)?.h ?? 1000;

// ───────────── Slides ─────────────

interface Quadro {
  alt: number;
  /** Margem de cima e de baixo. No story, o Instagram cobre o topo e a base com os botões. */
  topo: number;
  base: number;
}
const quadro = (formato: Campos["formato"]): Quadro => (formato === "story" ? { alt: FORMATOS.story.h, topo: 250, base: 300 } : { alt: FORMATOS.feed.h, topo: MARGEM, base: 70 });

const tela = (q: Quadro, y0: number, ...filhos: No[]) => h("div", { width: W, height: q.alt, position: "relative", fontFamily: "Host Grotesk", color: "#fff" }, fundo(q.alt, y0), ...filhos);

/** Título e texto no preto, em cima à esquerda. */
function cabeca(q: Quadro, y0: number, c: { selo: string; titulo: string; texto: string }, grande = 104, linhasTitulo = 2) {
  const yTitulo = q.topo + (c.selo ? 64 : 0);
  const lt = livre(y0, yTitulo + grande * linhasTitulo);
  const pt = ajusta(c.titulo, grande, 50, lt, linhasTitulo);
  const yTexto = yTitulo + pt * Math.min(linhasTitulo, Math.ceil((c.titulo.length * 0.52 * pt) / lt)) + 28;
  const lx = livre(y0, yTexto + 140);
  const px = ajusta(c.texto, 38, 27, lx, 3, 0.5);
  return h(
    "div",
    { position: "absolute", left: MARGEM, top: q.topo, flexDirection: "column" },
    c.selo ? selo(c.selo) : "",
    h("div", { fontSize: pt, fontWeight: 500, letterSpacing: -0.04 * pt, lineHeight: 1, marginTop: c.selo ? 30 : 0, width: lt }, c.titulo),
    c.texto ? h("div", { fontSize: px, color: NEVOA, marginTop: 26, lineHeight: 1.3, width: lx }, c.texto) : "",
  );
}

async function capaTrabalho(c: Campos, q: Quadro, x: Extra): Promise<No> {
  const alto = q.alt > 1500;
  const y0 = alto ? 1300 : 1060;
  const box = alto ? { x: 120, y: 780, w: 880, h: 680 } : { x: 200, y: 590, w: 800, h: 620 };
  return tela(q, y0, cabeca(q, y0, c), moldura(await figura(c, x, box.w, box.h), box.x, box.y, box.w, box.h), rodape("verde", q.base));
}

async function slideTrabalho(c: Campos, i: number, n: number, item: string, x: Extra): Promise<No> {
  const q = quadro("feed");
  const y0 = 1180;
  const pt = ajusta(item, 64, 40, livre(y0, 420), 3);
  const box = { x: 80, y: 470, w: 920, h: 800 };
  return tela(
    q,
    y0,
    h(
      "div",
      { position: "absolute", left: MARGEM, top: q.topo, flexDirection: "column" },
      selo(`${String(i + 2).padStart(2, "0")} / ${c.titulo.length > 28 ? `${c.titulo.slice(0, 27).trim()}…` : c.titulo}`),
      item ? h("div", { fontSize: pt, fontWeight: 500, letterSpacing: -0.035 * pt, lineHeight: 1.08, marginTop: 28, width: livre(y0, 420) }, item) : "",
    ),
    moldura(await figura(c, x, box.w, box.h, (i + 1) / n), box.x, box.y, box.w, box.h),
  );
}

async function fecho(c: Campos, x: Extra): Promise<No> {
  const q = quadro("feed");
  const y0 = 1080;
  return tela(
    q,
    y0,
    h(
      "div",
      { position: "absolute", left: MARGEM, top: 110, flexDirection: "column" },
      h("div", { fontSize: 100, fontWeight: 500, letterSpacing: -4, lineHeight: 1, width: 720 }, c.tipo === "dica" ? "Salve para não esquecer." : "Quer um site assim?"),
      h("div", { fontSize: 36, color: NEVOA, marginTop: 28, lineHeight: 1.3, width: 500 }, "Conte o que você precisa no briefing. A gente responde com a proposta."),
    ),
    moldura(await figura(c, x, 640, 520), 360, 610, 640, 520),
    rodape("verde", q.base, h("div", { fontSize: 32, fontWeight: 700, background: PRETO, color: VERDE, padding: "14px 26px" }, "Link na bio")),
  );
}

async function chamada(c: Campos, q: Quadro, x: Extra): Promise<No> {
  const alto = q.alt > 1500;
  const y0 = alto ? 1480 : 1120;
  const box = alto ? { x: 200, y: 860, w: 800, h: 600 } : { x: 320, y: 640, w: 680, h: 520 };
  return tela(
    q,
    y0,
    cabeca(q, y0, c, alto ? 104 : 84, 3),
    moldura(await figura(c, x, box.w, box.h), box.x, box.y, box.w, box.h),
    rodape("verde", q.base, h("div", { fontSize: 32, fontWeight: 700, background: PRETO, color: VERDE, padding: "14px 26px" }, "Peça o seu orçamento")),
  );
}

async function capaDica(c: Campos, x: Extra): Promise<No> {
  const q = quadro("feed");
  const y0 = 1120;
  return tela(
    q,
    y0,
    cabeca(q, y0, c, 96, 3),
    moldura(await figura(c, x, 680, 540), 320, 630, 680, 540),
    rodape("verde", q.base, h("div", { alignItems: "center", fontSize: 34, fontWeight: 700, color: PRETO }, "Arraste para o lado", seta())),
  );
}

async function slideDica(c: Campos, i: number, n: number, item: string, x: Extra): Promise<No> {
  const q = quadro("feed");
  const y0 = 1400;
  const pt = ajusta(item, 64, 42, 740, 3);
  return tela(
    q,
    y0,
    h(
      "div",
      { position: "absolute", left: MARGEM, top: q.topo, right: MARGEM },
      h("div", { width: 170, fontSize: 230, fontWeight: 700, color: VERDE, lineHeight: 0.85, letterSpacing: -10, flexShrink: 0 }, String(i + 1)),
      h("div", { flexDirection: "column", marginLeft: 20 }, selo(`${i + 1} de ${n}`, NEVOA), h("div", { fontSize: pt, fontWeight: 500, letterSpacing: -0.03 * pt, lineHeight: 1.1, marginTop: 22, width: 730 }, item)),
    ),
    moldura(await figura(c, x, 920, 800, n > 1 ? i / (n - 1) : 0), 80, 470, 920, 800),
  );
}

/** Dica em uma imagem só: título, imagem e a lista numerada. */
async function dicaInteira(c: Campos, q: Quadro, x: Extra): Promise<No> {
  const alto = q.alt > 1500;
  const y0 = q.alt + (alto ? 430 : 680);
  const pt = ajusta(c.titulo, alto ? 88 : 72, 48, 920, 2);
  const altBox = alto ? 520 : 400;
  const px = ajusta("x".repeat(Math.max(...c.itens.map((i) => i.length), 20)), alto ? 42 : 36, 26, 820, c.itens.length > 3 ? 1 : 2, 0.5);
  return tela(
    q,
    y0,
    h(
      "div",
      { position: "absolute", left: MARGEM, top: q.topo, flexDirection: "column", width: 920 },
      selo(c.selo || "Dica"),
      h("div", { fontSize: pt, fontWeight: 500, letterSpacing: -0.04 * pt, lineHeight: 1, marginTop: 24 }, c.titulo),
      h("div", { width: 920, height: altBox, marginTop: 36, borderRadius: 18, overflow: "hidden" }, img(await figura(c, x, 940, altBox + 20), { width: 920, height: altBox })),
      h(
        "div",
        { flexDirection: "column", marginTop: 36 },
        ...c.itens.map((it, i) =>
          h("div", { alignItems: "flex-start", marginTop: i ? 18 : 0 }, h("div", { fontSize: px, fontWeight: 700, color: VERDE, width: 64, flexShrink: 0 }, String(i + 1)), h("div", { fontSize: px, lineHeight: 1.22, width: 850 }, it)),
        ),
      ),
    ),
    rodape("preto", q.base),
  );
}

async function meme(c: Campos, q: Quadro, x: Extra): Promise<No> {
  const alto = q.alt > 1500;
  const y0 = alto ? 1400 : 1060;
  const pc = ajusta(c.titulo, alto ? 80 : 68, 42, 780, 2);
  const pv = ajusta(c.texto, alto ? 80 : 66, 40, 740, 2);
  const box = alto ? { y: 510, h: 700 } : { y: 300, h: 600 };
  return tela(
    q,
    y0,
    h("div", { position: "absolute", left: MARGEM, top: q.topo, height: box.y - q.topo - 40, alignItems: "center", width: 800 }, h("div", { fontSize: pc, fontWeight: 500, letterSpacing: -0.035 * pc, lineHeight: 1.08, width: 800 }, c.titulo)),
    moldura(await figura(c, x, 920, box.h), 80, box.y, 920, box.h),
    h("div", { position: "absolute", right: MARGEM, top: box.y + box.h + 50, width: 760, justifyContent: "flex-end", textAlign: "right", fontSize: pv, fontWeight: 700, letterSpacing: -0.035 * pv, lineHeight: 1.05, color: PRETO }, c.texto),
    rodape("verde", q.base),
  );
}

async function depoimento(c: Campos, q: Quadro, x: Extra): Promise<No> {
  const alto = q.alt > 1500;
  const y0 = q.alt + 500;
  const pt = ajusta(c.texto, alto ? 56 : 50, 30, 920, c.texto.length > 200 ? 7 : 5);
  const box = alto ? { y: 1080, h: 420 } : { y: 800, h: 390 };
  return tela(
    q,
    y0,
    h(
      "div",
      { position: "absolute", left: MARGEM, top: q.topo, flexDirection: "column", width: 920 },
      selo(c.selo || "Quem contratou"),
      h("div", { fontSize: 200, fontWeight: 700, color: VERDE, lineHeight: 0.8, marginTop: 34, height: 110 }, "“"),
      h("div", { fontSize: pt, fontWeight: 500, letterSpacing: -0.025 * pt, lineHeight: 1.22 }, c.texto),
      h("div", { alignItems: "baseline", marginTop: 34 }, h("div", { fontSize: 36, fontWeight: 700, color: VERDE }, c.titulo), x.negocio ? h("div", { fontSize: 32, color: NEVOA, marginLeft: 18 }, x.negocio) : ""),
    ),
    moldura(await figura(c, x, 680, box.h), 320, box.y, 680, box.h),
    rodape("preto", q.base),
  );
}

// ───────────── Saída ─────────────

const DIR_FONTES = join(process.cwd(), "app", "redes", "fontes");
let fontes: Promise<{ name: string; data: Buffer; weight: 400 | 500 | 700; style: "normal" }[]> | undefined;
export function lerFontes() {
  fontes ??= Promise.all(([400, 500, 700] as const).map(async (weight) => ({ name: "Host Grotesk", data: await readFile(join(DIR_FONTES, `host-grotesk-${weight}.woff`)), weight, style: "normal" as const }))).catch((e) => {
    fontes = undefined;
    throw e;
  });
  return fontes;
}

/** Os slides do post, na ordem, como elementos para o satori. */
export async function slides(c: Campos, x: Extra = {}): Promise<No[]> {
  const q = quadro(c.formato);
  if (c.tipo === "trabalho") {
    if (c.formato !== "carrossel") return [await capaTrabalho(c, q, x)];
    const itens = c.itens.length ? c.itens : ["", ""];
    return [await capaTrabalho(c, quadro("feed"), x), ...(await Promise.all(itens.map((it, i) => slideTrabalho(c, i, itens.length, it, x)))), await fecho(c, x)];
  }
  if (c.tipo === "chamada") return [await chamada(c, q, x)];
  if (c.tipo === "dica") return c.formato === "carrossel" ? [await capaDica(c, x), ...(await Promise.all(c.itens.map((it, i) => slideDica(c, i, c.itens.length, it, x)))), await fecho(c, x)] : [await dicaInteira(c, q, x)];
  if (c.tipo === "meme") return [await meme(c, q, x)];
  return [await depoimento(c, q, x)];
}

/** JPEG de cada slide (o Instagram não aceita PNG no feed sem recomprimir). */
export async function gerarImagens(c: Campos, x: Extra = {}): Promise<Buffer[]> {
  const [lista, f] = await Promise.all([slides(c, x), lerFontes()]);
  const q = quadro(c.formato === "carrossel" ? "feed" : c.formato);
  return Promise.all(
    lista.map(async (el) => {
      const s = await satori(el as never, { width: W, height: q.alt, fonts: f });
      return sharp(Buffer.from(s)).jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
    }),
  );
}
