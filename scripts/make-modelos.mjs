// Gera public/modelos/<código>/ (exemplo navegável, vídeo e fotos).
// Landing page e sistema: uma página, a partir do desenho, no repositório privado ao lado (o sistema mostra os dois lados sem precisar de servidor). Site institucional, loja e portal: várias páginas, a partir do próprio layout da Base Kest.
// Uso: node scripts/make-modelos.mjs [código...]     (--sem-video: só as páginas)
// Precisa de ../desenhos, de ../base (fontes) e do Chrome.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";
import { MODELOS } from "../app/lib/modelos.ts";
import { exemploDoLayout } from "./exemplo-do-layout.mjs";

process.chdir(join(import.meta.dirname, ".."));
const pedidos = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const lista = MODELOS.filter((m) => !pedidos.length || pedidos.includes(m.id));

/** Família da primeira fonte e os arquivos. Das outras, o nome sai do arquivo: big-shoulders vira "Big Shoulders". */
const FONTES = {
  "landing-prato": ['"Bricolage Grotesque";font-weight:400 800;font-stretch:75% 100%', ["bricolage"]],
  "landing-reforma": ["Archivo;font-weight:400 900;font-stretch:62% 125%", ["archivo"]],
  "landing-anilhas": ['"Hanken Grotesk";font-weight:400 800', ["hanken-grotesk", "big-shoulders;font-weight:400 900"]],
  "landing-corda": ["Gabarito;font-weight:400 800", ["gabarito"]],
  "sistema-oficina": ["Lexend;font-weight:400 800", ["lexend"]],
  "sistema-pousada": ['"Albert Sans";font-weight:400 800', ["albert-sans", "young-serif;font-weight:400"]],
  "sistema-crm": ['"Rethink Sans";font-weight:400 800', ["rethink-sans"]],
  "sistema-escola": ['"Radio Canada Big";font-weight:400 700', ["radio-canada-big"]],
  "sistema-restaurante": ['"Sofia Sans";font-weight:400 800', ["sofia-sans", "sofia-sans-extra-condensed;font-weight:700 900"]],
  "sistema-mercado": ["Geist;font-weight:400 800", ["geist"]],
  "landing-mergulho": ['"Host Grotesk";font-weight:300 800', ["host-grotesk"]],
};
/** Em que tela da rolagem tirar as fotos. Sem isso, no topo da página. */
const FOTO = { "landing-anilhas": 1.5, "institucional-planta": 1.85 };
/** As outras páginas que passam no fim do vídeo de um site de várias páginas. */
const PASSEIO = { "sistema-restaurante": ["#pedido/8", "#conta/6", "#cozinha"], "sistema-escola": ["#alunos", "#aluno/bianca", "#mensal"], "sistema-crm": ["#hoje/1", "#clientes", "#vendas"], "sistema-mercado": ["#caixa", "#contas"], "sistema-oficina": ["#carro/gol", "#dinheiro"], "sistema-pousada": ["#ficha/2", "#dinheiro"], "loja-cesta": ["cestas/festa", "entrega"], "loja-ficha": ["fones/duna", "comparar"], "loja-atelie": ["encomenda", "pecas/gota-funda"], "loja-arara": ["roupas/camisa-quintal", "roupas"], "loja-prateleira": ["produtos/cafe-em-grao", "produtos"], "portal-placar": ["jogos/estacao-x-moinho", "times"], "portal-linha": ["coberturas/festa-do-mar", "coberturas"], "portal-revista": ["reportagens/ouro-preto", "edicoes"], "portal-capa": ["noticias/ponte", "agenda"], "portal-receitas": ["receitas", "receitas/ovos"], "institucional-letra": ["areas", "prazos"], "institucional-olhar": ["servicos/consulta", "vacinas"], "institucional-janelas": ["especialidades", "equipe"], "institucional-pizza": ["a-casa", "festas"], "institucional-planta": ["projetos", "risque-a-sua"] };
/** Até que ponto da página inicial o vídeo rola, em pontos. Menos: mais devagar. */
const ATE = { "loja-cesta": 2300, "loja-arara": 2100, "loja-prateleira": 2300, "portal-placar": 5600, "portal-linha": 4600, "portal-revista": 3400, "portal-capa": 4300, "portal-receitas": 3300, "institucional-olhar": 2700, "institucional-letra": 3000, "landing-corda": 5200 };
/** Ajustes para o aviso do exemplo não brigar com a página. O menu dos sistemas de gestão fica preso embaixo, no celular. */
const AJUSTE = { "sistema-restaurante": "@media(min-width:901px){.parede{height:calc(100dvh - 3.6rem - clamp(4.6rem,5.4vw + 2.2vh,8.4rem))}.dentro{height:calc(100dvh - 3.6rem)}}", "sistema-escola": "@media(min-width:901px){.app{height:calc(100dvh - 3.6rem)}}@media(max-width:900px){.mk-fim{padding-bottom:6.5rem}}", "sistema-crm": ".mk-fim{padding-bottom:6.5rem}", "sistema-mercado": ".demo{display:none!important}@media(max-width:940px){.mk-fim{padding-bottom:6rem}}" };
/** Um toque no começo do vídeo, para mostrar o que a página faz. */
/** Segundos no começo, quando a primeira tela não tem o que rolar. */
const COMECO = { "sistema-restaurante": 4, "sistema-crm": 4, "sistema-escola": 4 };
const TOQUE = { "sistema-restaurante": "[data-f=levei]", "sistema-crm": ".ops button", "sistema-escola": ".vez .b", "loja-cesta": ".motivos button:nth-child(3)", "loja-prateleira": ".faixa .botao" };
/** Nada que pareça um endereço de verdade. */
const TROCAS = [
  [/franja\.com\.br/g, "franja.exemplo"],
  [/Rua das Tesouras, 210(, Curitiba)?/g, "Rua de Exemplo, 210"],
  [/Rua do Chafariz, 112, Centro, Tiradentes/g, "Rua de Exemplo, 112"],
  [/Rua das Oficinas, 480, Eldorado, Contagem/g, "Rua de Exemplo, 480"],
  [/ no centro de Tiradentes/g, " na mesma casa"],
  [/A casa abre às 7h/g, "A porta abre às 7h"],
  [/ em Contagem/g, ""],
  [/Desenho de exemplo, com dados inventados/g, "Página de exemplo, com dados inventados"],
];

const ESTILO = `
.mk{all:revert;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:.4rem 1.5rem;margin:0;padding:.55rem max(1rem,3vw);background:#0a0d0b;color:#fff;font:500 .95rem/1.4 Arial,sans-serif;letter-spacing:0;text-align:left;position:relative;z-index:60}
.mk p{all:unset;flex:1 1 18rem}.mk a{all:unset;cursor:pointer;padding:.35rem 0;font-weight:700;text-decoration:underline;text-underline-offset:4px;text-decoration-color:#62ce71;text-decoration-thickness:2px}
.mk a.mk-b{padding:.5rem 1rem;background:#62ce71;color:#0a0d0b;text-decoration:none}.mk a:focus-visible,.mk-d button:focus-visible{outline:3px solid #62ce71;outline-offset:3px}
.mk-fim{padding-block:2rem;font-size:1.1rem}
.mk-d{all:revert;box-sizing:border-box;width:min(30rem,calc(100vw - 2rem));margin:auto;padding:1.6rem;border:0;background:#fff;color:#0a0d0b;font:400 1.05rem/1.5 Arial,sans-serif;letter-spacing:0}
.mk-d:not([open]){display:none}.mk-d::backdrop{background:rgb(10 13 11/.7)}.mk-d p{all:revert;margin:0 0 1rem;font:inherit;color:inherit}.mk-d blockquote{all:revert;margin:0 0 1.2rem;padding:.8rem 1rem;background:#e8f7ea}
.mk-d button{all:unset;cursor:pointer;padding:.7rem 1.3rem;background:#0a0d0b;color:#fff;font-weight:700}`;

const pagina = (m) => {
  let h = readFileSync(`../desenhos/${m.id}/index.html`, "utf8");
  const [familia, arquivos] = FONTES[m.id] ?? [];
  if (!familia) throw new Error(`Diga em FONTES a fonte de ${m.id}`);
  const coisa = m.tipo === "sistema" ? "sistema" : "site";
  const quero = `/briefing?tipo=${m.tipo}&amp;visual=modelo&amp;modelo=${m.id}`;
  const nome = (a) => `"${a.replace(/(^|-)(.)/g, (_, t, l) => (t && " ") + l.toUpperCase())}"`;
  const faces = arquivos.map((x, i) => {
    const [a, ...resto] = x.split(";");
    return `@font-face{font-family:${i ? [nome(a), ...resto].join(";") : familia};src:url(f/${a}.woff2) format("woff2");font-display:swap}`;
  }).join("");
  for (const [de, para] of TROCAS) h = h.replace(de, para);
  h = h
    .replace(/<meta name="claude:search"[^>]*>\n?/, "")
    .replace(/<link[^>]*fonts\.(googleapis|gstatic)[^>]*>\n?/g, "")
    .replace(/<title>[^<]*<\/title>/, `<title>${m.nome}, exemplo de ${m.exemplo.toLowerCase()} | Mídia Kest</title>\n<meta name="robots" content="noindex">\n<link rel="icon" href="/favicon.svg">`)
    .replace(/<style>[\s\S]*?<\/style>/, (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace("<style>", `<style>${faces}`).replace("</style>", `${ESTILO}${AJUSTE[m.id] ?? ""}\n</style>`))
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<body([^>]*)>/, `<body$1>\n<aside class="mk" aria-label="Sobre este exemplo"><p>Exemplo de ${coisa} da Mídia Kest. O negócio é inventado.</p><a href="/modelos">Ver outros exemplos</a><a class="mk-b" href="${quero}">Quero um ${coisa} assim</a></aside>\n<div class="mk-palco" style="position:relative">`)
    .replace(
      /<\/body>/,
      `</div>
<aside class="mk mk-fim" aria-label="Sobre este modelo"><p>Este é o modelo ${m.nome}. No seu ${coisa} entram as suas cores, letras, fotos e textos, com outra abertura.</p><a href="/modelos">Ver outros exemplos</a><a class="mk-b" href="${quero}">Quero um ${coisa} assim</a></aside>
<dialog class="mk-d" aria-label="Botão do WhatsApp"><p>No ${coisa} pronto, este botão abre o WhatsApp do negócio com a mensagem:</p><blockquote></blockquote><form method="dialog"><button>Voltar ao exemplo</button></form></dialog>
<script>addEventListener("click",e=>{const a=e.target.closest('a[href*="wa.me"]');if(!a)return;e.preventDefault();const d=document.querySelector(".mk-d");d.querySelector("blockquote").textContent=new URL(a.href).searchParams.get("text")||"Oi! Vim pelo site.";d.showModal()},true)</script>
</body>`,
    );
  if (/googleapis|gstatic|claude:search|Tiradentes|Contagem|Curitiba/.test(h)) throw new Error(`${m.id}: sobrou algo que não pode ir ao ar`);
  return h;
};

for (const m of lista) {
  const para = `public/modelos/${m.id}`;
  if (m.paginas) {
    // A pasta é refeita: guarda o vídeo e as fotos para o caso de --sem-video.
    const guarda = ["video.mp4", "capa.webp", "celular.webp"].filter((a) => existsSync(`${para}/${a}`)).map((a) => [a, readFileSync(`${para}/${a}`)]);
    await exemploDoLayout(m, para, { estilo: ESTILO });
    for (const [a, b] of guarda) writeFileSync(`${para}/${a}`, b);
    continue;
  }
  rmSync(`${para}/f`, { recursive: true, force: true });
  mkdirSync(para, { recursive: true });
  cpSync(`../desenhos/${m.id}/f`, `${para}/f`, { recursive: true });
  for (const a of FONTES[m.id][1].map((x) => x.split(";")[0])) cpSync(`../base/layouts/${m.id}/site/kest/fontes/${a}.woff2`, `${para}/f/${a}.woff2`);
  writeFileSync(`${para}/index.html`, pagina(m));
  console.log(m.id, "página pronta");
}
if (process.argv.includes("--sem-video")) process.exit(0);

// ───────────── Vídeo da rolagem e foto no celular ─────────────
const { chrome, z } = await import("../../desenhos/ferramentas/cdp.mjs");
const TIPOS = { html: "text/html; charset=utf-8", webp: "image/webp", svg: "image/svg+xml", woff2: "font/woff2", js: "text/javascript", css: "text/css", data: "text/x-script" };
const servidor = http.createServer((q, r) => {
  try {
    const pedido = decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html");
    const p = /\.\w+$/.test(pedido) ? pedido : `${pedido}.html`;
    r.writeHead(200, { "content-type": TIPOS[p.split(".").pop()] ?? "" }).end(readFileSync(`public${p}`));
  } catch {
    r.writeHead(404).end();
  }
}).listen(3979);
const QPS = 24, SEGUNDOS = 13, PARADO = 1.2;
const c = await chrome("http://127.0.0.1:3979", 9363, tmpdir());
for (const m of lista) {
  const quadros = mkdtempSync(join(tmpdir(), "mk-"));
  const para = `public/modelos/${m.id}`;
  const foto = async () => Buffer.from((await c.cmd("Page.captureScreenshot", { format: "jpeg", quality: 92 })).data, "base64");
  const abre = async (pagina = "") => {
    await c.ir(`/modelos/${m.id}/${pagina}`);
    await c.js("document.head.insertAdjacentHTML('beforeend','<style>.mk{display:none!important}html{scrollbar-width:none;scroll-behavior:auto!important}</style>');document.querySelectorAll('img').forEach(i=>i.loading='eager');dispatchEvent(new Event('resize'))");
    await z(1800);
  };
  await c.tela(1280, 800);
  await abre();
  const naFoto = async () => {
    await c.js(`scrollTo({top:innerHeight*${FOTO[m.id] ?? 0},behavior:"instant"})`);
    await z(1200);
    return sharp(await foto());
  };
  await (await naFoto()).resize(960).webp({ quality: 80 }).toFile(`${para}/capa.webp`);
  // Quem tem várias páginas mostra o começo do início e passa por mais duas.
  const passeio = PASSEIO[m.id] ?? [];
  const trechos = [["", passeio.length ? (COMECO[m.id] ?? 7.5) : SEGUNDOS, ATE[m.id] ?? (passeio.length ? 5200 : 8200)], ...passeio.map((p) => [p, 3.2, 1700])];
  let n = 0;
  for (const [pagina, segundos, ate] of trechos) {
    if (pagina) await abre(pagina);
    else await c.js('scrollTo({top:0,behavior:"instant"})');
    const fim = Math.min(await c.js("document.documentElement.scrollHeight-innerHeight"), ate);
    const total = Math.round(QPS * segundos), inicio = QPS * (pagina ? 0.8 : PARADO);
    for (let i = 0; i < total; i++) {
      if (!pagina && i === Math.round(QPS * 0.8) && TOQUE[m.id]) await c.js(`document.querySelector("${TOQUE[m.id]}").click()`);
      const t = Math.max(0, Math.min(1, (i - inicio) / (total - inicio - QPS * 0.6)));
      await c.js(`scrollTo({top:${Math.round(fim * t)},behavior:"instant"});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
      writeFileSync(join(quadros, `${String(n++).padStart(4, "0")}.jpg`), await foto());
    }
  }
  const r = spawnSync(ffmpeg, ["-y", "-loglevel", "error", "-framerate", String(QPS), "-i", join(quadros, "%04d.jpg"), "-vf", "scale=960:600:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", "29", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${para}/video.mp4`], { stdio: "inherit" });
  if (r.status) throw new Error("ffmpeg falhou");
  rmSync(quadros, { recursive: true, force: true });
  // O que foi para a sacola no vídeo não aparece na foto do celular.
  await c.js("localStorage.clear();sessionStorage.clear()");
  await c.tela(390, 800);
  await abre();
  await (await naFoto()).webp({ quality: 80 }).toFile(`${para}/celular.webp`);
  console.log(m.id, "vídeo e fotos prontos");
}
if (c.erros.length) console.log("erros de JavaScript:", c.erros);
c.fecha();
servidor.close();
process.exit(c.erros.length ? 1 : 0);
