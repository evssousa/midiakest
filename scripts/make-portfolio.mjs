// Gera public/portfolio/*.webp (1000 px de largura) a partir das capturas.
// Uso: node scripts/make-portfolio.mjs <pasta com animeprofile.png, respawnou.png, vibecoin.png e criasite.png em 1440x2800>
import sharp from "sharp";

const cap = process.argv[2];
const antigo = "../sites-recriar/eversonsousa/arquivos/uploads/2022";
// [arquivo, recorte opcional { left, top, width, height }]
const semCookies = { left: 0, top: 0, width: 1440, height: 2500 }; // o aviso de cookies fica no rodapé da captura
const itens = {
  animeprofile: [`${cap}/animeprofile.png`, semCookies],
  respawnou: [`${cap}/respawnou.png`, semCookies],
  vibecoin: [`${cap}/vibecoin.png`, semCookies],
  criasite: [`${cap}/criasite.png`, semCookies],
  raiafi: ["../raiafi/docs/screenshots/descobrir.webp"],
  levelcards: [`${antigo}/02/levelcards.png`],
  "alves-jalecos": [`${antigo}/04/alvesjalecos.png`],
  "larissa-jalecos": [`${antigo}/04/larissajalecos.png`],
  // Montagens quadradas com moldura: recorta só o site.
  // Site novo. Captura da versão arquivada em 23/02/2025 com os estilos do próprio site (a loja estava em recesso em dez/2026).
  "yone-jalecos": ["scripts/capturas/yone-jalecos.png"],
  "karate-paramoti": [`${antigo}/04/karate-paramoti.png`, { left: 54, top: 52, width: 972, height: 1028 }],
};
for (const [nome, [arq, recorte]] of Object.entries(itens)) {
  let im = sharp(arq);
  if (recorte) im = im.extract(recorte);
  const o = await im.resize({ width: 1000 }).webp({ quality: 76 }).toFile(`public/portfolio/${nome}.webp`);
  console.log(nome, "h:", o.height, Math.round(o.size / 1024) + " KB");
}
