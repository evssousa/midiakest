// O exemplo de um site de várias páginas, gerado do próprio layout da Base Kest: cada página vira um arquivo pronto em public/modelos/<código>/.
// Usado pelo make-modelos.mjs. Monta o layout em ../base/base/.exemplo, compila com o endereço do exemplo e copia o resultado.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const BASE = join(import.meta.dirname, "../../base");
const SITE = join(BASE, "base/.exemplo");

const arquivosDe = (p) => readdirSync(p, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name));
const troca = (arquivo, ...trocas) => {
  const f = join(SITE, arquivo);
  let s = readFileSync(f, "utf8");
  for (const [de, para] of trocas) {
    if (!s.includes(de)) throw new Error(`${arquivo} mudou na Base Kest: não achei ${de}`);
    s = s.replaceAll(de, para);
  }
  writeFileSync(f, s);
};

/** A barra da agência e o aviso no lugar do WhatsApp, em volta do site. */
const moldura = ({ estilo, quero, nome }) => `import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
const ESTILO = ${JSON.stringify(estilo)};
export function Exemplo({ children }: { children: ReactNode }) {
  const aviso = useRef<HTMLDialogElement>(null);
  const [mensagem, mudar] = useState("");
  const { pathname } = useLocation();
  useEffect(() => {
    const clicou = (e: MouseEvent) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[href*="wa.me"], a[href*="google.com/maps"]');
      if (!a) return;
      e.preventDefault();
      if (a.href.includes("/maps")) return;
      mudar(new URL(a.href).searchParams.get("text") || "Oi! Vim pelo site.");
      aviso.current!.showModal();
    };
    addEventListener("click", clicou, true);
    return () => removeEventListener("click", clicou, true);
  }, []);
  const saidas = (
    <>
      <a href="/modelos">Ver outros exemplos</a>
      <a className="mk-b" href=${JSON.stringify(quero)}>Quero um site assim</a>
    </>
  );
  return (
    <>
      <style>{ESTILO}</style>
      <aside className="mk" aria-label="Sobre este exemplo"><p>Exemplo de site da Mídia Kest. O negócio é inventado.</p>{saidas}</aside>
      <div className="mk-palco" style={{ position: "relative" }} data-pagina={pathname}>{children}</div>
      <aside className="mk mk-fim" aria-label="Sobre este modelo"><p>Este é o modelo ${nome}. No seu site entram as suas cores, letras, fotos e textos, com outra abertura.</p>{saidas}</aside>
      <dialog className="mk-d" ref={aviso} aria-label="Botão do WhatsApp"><p>No site pronto, este botão abre o WhatsApp do negócio com a mensagem:</p><blockquote>{mensagem}</blockquote><form method="dialog"><button>Voltar ao exemplo</button></form></dialog>
    </>
  );
}
`;

export async function exemploDoLayout(m, para, { estilo }) {
  const { montar } = await import(pathToFileURL(join(BASE, "scripts/montar.mjs")).href);
  const endereco = `/modelos/${m.id}`;
  rmSync(SITE, { recursive: true, force: true });
  montar(SITE, { layout: m.id });

  // O painel do cliente e os endereços do servidor não vão para o exemplo.
  const rotas = join(SITE, "app/routes.ts");
  writeFileSync(rotas, readFileSync(rotas, "utf8").replace(/  \/\/ `solta`:[\s\S]*(?=\] satisfies)/, ""));
  writeFileSync(join(SITE, "app/Exemplo.tsx"), moldura({ estilo: estilo.replace(/\s*\n\s*/g, ""), quero: `/briefing?tipo=${m.tipo}&visual=modelo&modelo=${m.id}`, nome: m.nome }));
  troca("app/root.tsx", ['import { SITE } from "@kest/site";', 'import { SITE } from "@kest/site";\nimport { Exemplo } from "./Exemplo";'], ["return <Outlet />;", "return <Exemplo><Outlet /></Exemplo>;"], ['href: "/favicon.svg"', 'href: "/favicon.svg?exemplo"'], ['<a href="/" className="botao">', `<a href="${endereco}/" className="botao">`]);
  troca("app/base/seo.ts", ['{ tagName: "link", rel: "canonical", href: enderecoCompleto(caminho) },', ""], ['fora ? "noindex, nofollow" : "index, follow, max-image-preview:large"', '"noindex, nofollow"'], ["export function seo({ titulo, descricao = SITE.descricao, caminho, imagem, fora }", "export function seo({ titulo, descricao = SITE.descricao, caminho, imagem }"]);
  troca("vite.config.ts", ["defineConfig({", `defineConfig({\n  base: "${endereco}/",`]);
  writeFileSync(
    join(SITE, "react-router.config.ts"),
    `import type { Config } from "@react-router/dev/config";
import { MAPA } from "./app/paginas/mapa.ts";
export default { ssr: true, basename: "${endereco}/", routeDiscovery: { mode: "initial" }, prerender: [...MAPA] } satisfies Config;
`,
  );
  // O compilador lê esta lista antes de conhecer os atalhos de pasta.
  const mapa = join(SITE, "app/paginas/mapa.ts");
  writeFileSync(mapa, readFileSync(mapa, "utf8").replace('"@kest/conteudo"', '"../../kest/conteudo.ts"'));
  // As fotos ficam em public/ e são chamadas pelo endereço inteiro.
  for (const f of [join(SITE, "kest"), join(SITE, "app/blocos"), join(SITE, "app/paginas")].flatMap(arquivosDe).filter((f) => /\.(tsx?|css)$/.test(f))) {
    const s = readFileSync(f, "utf8");
    const novo = s.replace(/(["'`(])\/fotos\//g, `$1${endereco}/fotos/`);
    if (novo !== s) writeFileSync(f, novo);
  }

  const rr = join(BASE, "base/node_modules/@react-router/dev/bin.cjs");
  execFileSync(process.execPath, [rr, "typegen"], { cwd: SITE });
  execFileSync(process.execPath, [rr, "build"], { cwd: SITE, stdio: "pipe" });

  const feito = join(SITE, "build/client");
  const paginas = join(feito, endereco);
  // "equipe/index.html" vira "equipe.html": o servidor acha a página sem a barra no fim.
  for (const f of arquivosDe(paginas).filter((f) => f.endsWith("index.html") && f !== join(paginas, "index.html"))) renameSync(f, `${join(f, "..")}.html`);
  rmSync(para, { recursive: true, force: true });
  mkdirSync(para, { recursive: true });
  for (const d of readdirSync(paginas)) cpSync(join(paginas, d), join(para, d), { recursive: true });
  for (const d of ["assets", "fotos"]) if (existsSync(join(feito, d))) cpSync(join(feito, d), join(para, d), { recursive: true });
  for (const d of arquivosDe(para).filter((f) => /compartilhar\.jpg$/.test(f))) rmSync(d);
  rmSync(SITE, { recursive: true, force: true });

  const tudo = arquivosDe(para);
  const texto = tudo.filter((f) => /\.(html|js|data)$/.test(f)).map((f) => readFileSync(f, "utf8")).join("\n");
  if (/googleapis|gstatic/.test(texto)) throw new Error(`${m.id}: fonte de fora`);
  if (/painel\/entrar/.test(texto)) throw new Error(`${m.id}: o painel foi junto`);
  if (tudo.some((f) => f.endsWith(".map"))) throw new Error(`${m.id}: mapa do código foi junto`);
  const html = tudo.filter((f) => f.endsWith(".html"));
  console.log(m.id, `${html.length} páginas prontas,`, Math.round(tudo.reduce((s, f) => s + statSync(f).size, 0) / 1024), "KB");
  return html;
}
