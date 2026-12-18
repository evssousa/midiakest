// Gera os ícones e as versões da logo em public/ a partir dos polígonos da marca.
// Os mesmos pontos estão em app/components/ui.tsx. A imagem de compartilhamento (og.png) sai de scripts/og.html.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const A = "168,94 237,94 146,216 246,216 217,349 222,277 10,277";
const B = "273,8 268,80 481,80 322,266 251,266 345,139 245,139";
const VERDE = "#62ce71";
const PRETO = "#0a0d0b";
const marca = (b = "#fff") => `<polygon fill="${VERDE}" points="${A}"/><polygon fill="${b}" points="${B}"/>`;

/** Quadrado preto com a marca no centro; `folga` é a margem em volta. */
const quadrado = (folga) => {
  const l = 480 + folga * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${6 - folga} ${179 - l / 2} ${l} ${l}"><rect x="${6 - folga}" y="${179 - l / 2}" width="${l}" height="${l}" fill="${PRETO}"/>${marca()}</svg>`;
};
const solta = (b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 4 480 350">${marca(b)}</svg>`;

await writeFile("public/favicon.svg", quadrado(24));
await writeFile("public/logo-fundo-escuro.svg", solta("#fff"));
await writeFile("public/logo-fundo-claro.svg", solta(PRETO));
const png = (svg, t, arq) => sharp(Buffer.from(svg), { density: 300 }).resize(t, t).png().toFile(`public/${arq}`);
await png(quadrado(24), 48, "favicon-48.png");
await png(quadrado(70), 180, "apple-touch-icon.png");
await png(quadrado(90), 512, "logo-512.png");
// Foto de perfil das redes: folga maior porque o Instagram corta em círculo.
await png(quadrado(170), 1080, "logo-perfil-1080.png");
console.log("ícones gerados");
