// Vídeo curto sem voz (1080 × 1920) no visual "Corte": as camadas são PNGs da mesma arte e o ffmpeg faz o movimento.
// O servidor tem um processador só, dividido entre os sites: um vídeo por vez, em segundo plano e com prioridade baixa.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { constants, setPriority, tmpdir } from "node:os";
import { join } from "node:path";
import ffmpegStatic from "ffmpeg-static";
import satori from "satori";
import sharp from "sharp";
import { MARCA_A, MARCA_B } from "../lib/marca.ts";
import { PROJETOS } from "../lib/site.ts";
import { ajusta, figura, h, K, lerFontes, MARGEM, NEVOA, PRETO, rodape, selo, svg, VERDE, type Extra, type No } from "./arte.server.ts";
import { trilha } from "./musica.ts";
import type { Campos } from "./tipos.ts";

const W = 1080;
const H = 1920;
const FPS = 30;
const LARGO = W - 2 * MARGEM;
const FECHO = 2.8;
/** O que o corte sobe de uma borda à outra. */
const SUBIDA = Math.round(W * K);

// ───────────── Roteiro ─────────────

export interface Cena {
  de: number;
  ate: number;
  /** Altura do texto na tela. */
  y: number;
  no: No;
}
export interface Roteiro {
  cenas: Cena[];
  /** Quando começa o fecho e quando o vídeo termina. */
  fecho: number;
  total: number;
  caixa: { x: number; y: number; w: number; h: number };
  /** Altura do corte na borda esquerda durante as cenas. */
  corte: number;
  rodapeSobre: "preto" | "verde";
  chamada: string;
}

/** Tempo de leitura, em segundos. */
export const leitura = (t: string, max = 5) => Math.round(Math.min(max, Math.max(2.2, 1.4 + t.length / 20)) * 10) / 10;

const coluna = (...f: No[]) => h("div", { flexDirection: "column", width: LARGO, color: "#fff", fontFamily: "Host Grotesk" }, ...f);
const titulo = (t: string, max: number, linhas: number) => {
  const px = ajusta(t, max, 46, LARGO, linhas);
  return h("div", { fontSize: px, fontWeight: 500, letterSpacing: -0.035 * px, lineHeight: 1.08, width: LARGO }, t);
};
const capa = (c: Campos, comTexto: boolean) =>
  coluna(
    c.selo ? h("div", { marginBottom: 24 }, selo(c.selo)) : "",
    titulo(c.titulo, 92, comTexto && c.texto ? 2 : 3),
    comTexto && c.texto ? h("div", { fontSize: ajusta(c.texto, 38, 32, LARGO, 3, 0.5), color: NEVOA, marginTop: 24, lineHeight: 1.3, width: LARGO }, c.texto) : "",
  );

export function roteiro(c: Campos, x: Extra = {}): Roteiro {
  const base = { caixa: { x: MARGEM, y: 700, w: LARGO, h: 750 }, corte: 1530, rodapeSobre: "verde" as const, chamada: c.tipo === "dica" ? "Salve para não esquecer." : c.tipo === "trabalho" ? "Quer um site assim?" : "Vamos fazer o seu?" };
  const cenas: Cena[] = [];
  let t = 0.3;
  const poe = (no: No, dur: number, y = 250) => {
    cenas.push({ de: t, ate: t + dur, y, no });
    t += dur;
  };
  const fim = (r: Omit<Roteiro, "cenas" | "fecho" | "total">): Roteiro => ({ ...r, cenas, fecho: t, total: t + FECHO });

  if (c.tipo === "depoimento") {
    const px = ajusta(c.texto, 60, 34, LARGO, c.texto.length > 200 ? 8 : 6);
    poe(
      coluna(
        selo(c.selo || "Quem contratou"),
        h("div", { fontSize: 200, fontWeight: 700, color: VERDE, lineHeight: 0.8, marginTop: 34, height: 110 }, "“"),
        h("div", { fontSize: px, fontWeight: 500, letterSpacing: -0.025 * px, lineHeight: 1.22, width: LARGO }, c.texto),
        h("div", { fontSize: 36, fontWeight: 700, color: VERDE, marginTop: 34 }, c.titulo),
        x.negocio ? h("div", { fontSize: 32, color: NEVOA, marginTop: 6 }, x.negocio) : "",
      ),
      leitura(c.texto, 11),
    );
    return fim({ ...base, caixa: { x: 320, y: 1080, w: 680, h: 420 }, corte: H + 500, rodapeSobre: "preto" });
  }
  if (c.tipo === "meme") {
    // A situação fica na tela; a virada entra depois, embaixo da imagem.
    const antes = leitura(c.titulo, 4);
    const depois = leitura(c.texto, 5) + 0.6;
    const pv = ajusta(c.texto, 76, 40, 760, 3);
    cenas.push({ de: t, ate: t + antes + depois, y: 270, no: coluna(titulo(c.titulo, 80, 2)) });
    cenas.push({
      de: t + antes,
      ate: t + antes + depois,
      y: 1230,
      no: h("div", { width: LARGO, justifyContent: "flex-end", fontFamily: "Host Grotesk" }, h("div", { width: 780, justifyContent: "flex-end", textAlign: "right", fontSize: pv, fontWeight: 700, letterSpacing: -0.035 * pv, lineHeight: 1.05, color: PRETO }, c.texto)),
    });
    t += antes + depois;
    return fim({ ...base, caixa: { x: MARGEM, y: 490, w: LARGO, h: 690 }, corte: 1370 });
  }
  if (c.tipo === "chamada") {
    poe(capa(c, false), leitura(c.titulo));
    if (c.texto) poe(coluna(titulo(c.texto, 64, 5)), leitura(c.texto, 6));
    return fim(base);
  }
  poe(capa(c, true), leitura(`${c.titulo} ${c.texto}`));
  c.itens.forEach((it, i) => poe(coluna(h("div", { marginBottom: 24 }, selo(c.tipo === "dica" ? `${i + 1} de ${c.itens.length}` : c.titulo.slice(0, 28))), titulo(it, 80, 3)), leitura(it, 4.5)));
  return fim(base);
}

// ───────────── Montagem ─────────────

async function png(no: No, w: number, alt: number) {
  const s = await satori(no as never, { width: w, height: alt, fonts: await lerFontes() });
  return sharp(Buffer.from(s)).png({ compressionLevel: 3 }).toBuffer();
}
const pngSvg = (s: string) => sharp(Buffer.from(s)).png({ compressionLevel: 3 }).toBuffer();

/** De 0 a 1, freando no fim, entre `a` e `a + d` segundos. */
const vai = (a: number, d: number) => `(1-pow(1-clip((t-${a.toFixed(2)})/${d},0,1),3))`;

export const caminhoFfmpeg = () => process.env.FFMPEG || (ffmpegStatic as unknown as string | null) || "ffmpeg";

/** Monta o MP4 em `dir` e devolve o caminho. `andou` recebe de 0 a 1. */
export async function montarVideo(c: Campos, x: Extra, dir: string, andou: (p: number) => void = () => {}, sinal?: AbortSignal): Promise<string> {
  const r = roteiro(c, x);
  const { caixa: b } = r;
  const entradas: string[] = [];
  const poe = async (nome: string, dados: Buffer) => {
    const p = join(dir, nome);
    await writeFile(p, dados);
    entradas.push("-i", p);
    return entradas.length / 2 - 1;
  };

  // A imagem é mais alta que a moldura: ela desliza lá dentro o vídeo inteiro.
  const dentro = { w: b.w - 20, h: b.h - 20 };
  const site = PROJETOS.find((p) => p.id === c.imagem);
  const sobra = site ? Math.floor((site.h * dentro.w) / 1000) - dentro.h : c.imagem === "marca" ? 60 : dentro.h * 0.25;
  const passeio = Math.max(0, Math.floor(Math.min(sobra, 1.1 * b.h, 130 * r.fecho)));
  const folha = await figuraAlta(c, x, dentro.w, dentro.h, passeio);
  const verde = await poe("verde.png", await pngSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${SUBIDA + H}"><polygon fill="${VERDE}" points="0,${SUBIDA} ${W},0 ${W},${SUBIDA + H} 0,${SUBIDA + H}"/></svg>`));
  const tela = await poe("tela.png", folha);
  // Borda com o canto de fora arredondado; o de dentro cobre a quina da imagem.
  const borda = await poe("borda.png", await pngSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w}" height="${b.h}"><rect x="5" y="5" width="${b.w - 10}" height="${b.h - 10}" rx="13" fill="none" stroke="${PRETO}" stroke-width="10"/></svg>`));
  const pe = await poe("pe.png", await png(h("div", { width: W, height: 90, position: "relative", fontFamily: "Host Grotesk" }, rodape(r.rodapeSobre, 0)), W, 90));
  const textos: number[] = [];
  for (const [i, cena] of r.cenas.entries()) textos.push(await poe(`texto${i}.png`, await png(h("div", { width: LARGO, height: cena.y > 1000 ? 300 : b.y - cena.y - 20 }, cena.no), LARGO, cena.y > 1000 ? 300 : b.y - cena.y - 20)));
  const metade = (pontos: string) => pngSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="560" height="408" viewBox="6 4 480 350"><polygon fill="${PRETO}" points="${pontos}"/></svg>`);
  const la = await poe("la.png", await metade(MARCA_A));
  const lb = await poe("lb.png", await metade(MARCA_B));
  const fecho = await poe(
    "fecho.png",
    await png(
      h(
        "div",
        { width: LARGO, height: 520, flexDirection: "column", alignItems: "center", fontFamily: "Host Grotesk", color: PRETO },
        h("div", { fontSize: ajusta(r.chamada, 92, 60, LARGO, 1), fontWeight: 500, letterSpacing: -3.5, lineHeight: 1.05, textAlign: "center" }, r.chamada),
        h("div", { fontSize: 40, marginTop: 26, textAlign: "center" }, "Conte o que você precisa no briefing."),
        h("div", { fontSize: 40, fontWeight: 700, marginTop: 56, background: PRETO, color: VERDE, padding: "18px 40px" }, "Link na bio"),
        h("div", { fontSize: 36, fontWeight: 700, marginTop: 44 }, "midiakest.com.br"),
      ),
      LARGO,
      520,
    ),
  );
  if (c.musica) {
    const p = join(dir, "som.wav");
    await writeFile(p, await trilha(c.musica, r.total));
    entradas.push("-i", p);
  } else entradas.push("-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo");
  const som = r.cenas.length + 7;

  // ───── Filtros: cada camada vira um quadro parado que se repete; quem se move é a posição no overlay.
  const T = r.total.toFixed(2);
  const f: string[] = [`color=c=${PRETO.replace("#", "0x")}:s=${W}x${H}:r=${FPS}:d=${T}[v0]`];
  let v = "v0";
  let n = 0;
  const parada = `format=rgba,loop=loop=-1:size=1,setpts=N/${FPS}/TB`;
  const camada = (i: number, extra: string, px: string, py: string, de: number, ate: number) => {
    f.push(`[${i}:v]${parada}${extra}[c${n}]`, `[${v}][c${n}]overlay=x='${px}':y='${py}':enable='between(t,${de.toFixed(2)},${ate.toFixed(2)})':eval=frame[o${n}]`);
    v = `o${n++}`;
  };
  const sai = vai(r.fecho, 0.5);
  camada(verde, "", "0", `${H}-${H + SUBIDA - r.corte}*${vai(0, 0.8)}-${r.corte}*${sai}`, 0, r.total);
  const yCaixa = (folga: number) => `${b.y + folga}+${H - b.y}*(1-${vai(0.25, 0.8)})+${H - b.y}*${vai(r.fecho - 0.1, 0.6)}`;
  // Começa devagar, percorre e para antes do fecho.
  const p = `clip((t-1.2)/${Math.max(1, r.fecho - 1.8).toFixed(2)},0,1)`;
  camada(tela, `,crop=${dentro.w}:${dentro.h}:0:'${passeio}*(${p})*(${p})*(3-2*(${p}))'`, String(b.x + 10), yCaixa(10), 0.2, r.fecho + 0.7);
  camada(borda, "", String(b.x), yCaixa(0), 0.2, r.fecho + 0.7);
  camada(pe, `,fade=t=in:st=1:d=0.4:alpha=1,fade=t=out:st=${(r.fecho - 0.1).toFixed(2)}:d=0.2:alpha=1`, "0", String(H - 300 - 90), 1, r.fecho + 0.1);
  r.cenas.forEach((cena, i) => {
    const ate = cena.ate - 0.05;
    camada(textos[i], `,fade=t=in:st=${cena.de.toFixed(2)}:d=0.35:alpha=1,fade=t=out:st=${(ate - 0.25).toFixed(2)}:d=0.25:alpha=1`, String(MARGEM), `${cena.y}+50*(1-${vai(cena.de, 0.6)})`, cena.de, ate);
  });
  // Fecho no verde: as duas metades da logo se encontram.
  const junta = vai(r.fecho + 0.25, 0.7);
  camada(la, "", `260-800*(1-${junta})`, `480+300*(1-${junta})`, r.fecho + 0.2, r.total);
  camada(lb, "", `260+820*(1-${junta})`, `480-300*(1-${junta})`, r.fecho + 0.2, r.total);
  camada(fecho, `,fade=t=in:st=${(r.fecho + 0.7).toFixed(2)}:d=0.35:alpha=1`, String(MARGEM), `1010+40*(1-${vai(r.fecho + 0.7, 0.5)})`, r.fecho + 0.7, r.total);
  f.push(`[${v}]format=yuv420p[saida]`);

  const saida = join(dir, "video.mp4");
  await rodar(
    ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-filter_threads", "1", "-filter_complex_threads", "1", ...entradas, "-filter_complex", f.join(";"), "-map", "[saida]", "-map", `${som}:a`, "-t", T, "-r", String(FPS)]
      .concat(["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-threads", "1", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-progress", "pipe:1", saida]),
    r.total,
    andou,
    sinal,
  );
  return saida;
}

/** A imagem do post, `passeio` pixels mais alta que a moldura. */
async function figuraAlta(c: Campos, x: Extra, w: number, alt: number, passeio: number): Promise<Buffer> {
  // `figura` desconta os 20 px da borda.
  const src = await figura(c, x, w + 20, alt + passeio + 20);
  return sharp(Buffer.from(src.slice(src.indexOf(",") + 1), "base64")).resize(w, alt + passeio, { fit: "cover", position: "top" }).flatten({ background: "#fff" }).png({ compressionLevel: 3 }).toBuffer();
}

function rodar(args: string[], total: number, andou: (p: number) => void, sinal?: AbortSignal) {
  return new Promise<void>((ok, erro) => {
    const p = spawn(caminhoFfmpeg(), args, { stdio: ["ignore", "pipe", "pipe"], signal: sinal, windowsHide: true });
    try {
      if (p.pid) setPriority(p.pid, constants.priority.PRIORITY_LOW);
    } catch {
      // Sem permissão para baixar a prioridade: segue normal.
    }
    let msg = "";
    p.stdout.on("data", (d) => {
      const us = [...String(d).matchAll(/out_time_us=(\d+)/g)].at(-1)?.[1];
      if (us) andou(Math.min(1, Number(us) / 1e6 / total));
    });
    p.stderr.on("data", (d) => (msg = (msg + d).slice(-1500)));
    p.on("error", erro);
    p.on("close", (cod) => (cod === 0 ? ok() : erro(new Error(`ffmpeg saiu com ${cod}: ${msg.slice(-600)}`))));
  });
}

// ───────────── Fila de um ─────────────

interface Trabalho {
  estado: "fazendo" | "pronto" | "erro";
  andou: number;
  arquivo?: string;
  tamanho?: number;
}
const trabalhos = new Map<string, Trabalho>();
const GUARDA = 60 * 60_000;
const LIMITE_TEMPO = 8 * 60_000;

export const fazendoVideo = () => [...trabalhos.values()].some((t) => t.estado === "fazendo");
export const verVideo = (token: string) => trabalhos.get(token);

/** Começa o vídeo em segundo plano e devolve o código para acompanhar. null: já tem um sendo feito. O arquivo some depois de 1 hora. */
export function comecarVideo(c: Campos, x: Extra): string | null {
  if (fazendoVideo()) return null;
  const token = randomBytes(16).toString("hex");
  const t: Trabalho = { estado: "fazendo", andou: 0 };
  trabalhos.set(token, t);
  void (async () => {
    let dir = "";
    try {
      dir = await mkdtemp(join(tmpdir(), "redes-"));
      const arquivo = await montarVideo(c, x, dir, (p) => (t.andou = p), AbortSignal.timeout(LIMITE_TEMPO));
      t.tamanho = (await stat(arquivo)).size;
      t.arquivo = arquivo;
      t.estado = "pronto";
    } catch (e) {
      t.estado = "erro";
      console.error("[redes] vídeo:", (e as Error).message);
    }
    setTimeout(() => {
      trabalhos.delete(token);
      if (dir) void rm(dir, { recursive: true, force: true }).catch(() => {});
    }, GUARDA).unref();
  })();
  return token;
}
