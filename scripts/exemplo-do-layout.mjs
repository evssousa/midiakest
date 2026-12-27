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
  // Vazia: a pessoa mandou um formulário, e não um WhatsApp.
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
    // Lista de e-mails e formulário: no exemplo não há para onde mandar.
    const mandou = (e: SubmitEvent) => {
      if ((e.target as HTMLFormElement).method !== "post") return;
      e.preventDefault();
      e.stopPropagation();
      mudar("");
      aviso.current!.showModal();
    };
    addEventListener("click", clicou, true);
    addEventListener("submit", mandou, true);
    return () => {
      removeEventListener("click", clicou, true);
      removeEventListener("submit", mandou, true);
    };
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
      <dialog className="mk-d" ref={aviso} aria-label="No site pronto">{mensagem ? <><p>{"No site pronto, este botão abre o WhatsApp com a mensagem:"}</p><blockquote style={{ whiteSpace: "pre-line" }}>{mensagem}</blockquote></> : <p>No site pronto, isto chega no painel de quem cuida do site. Aqui no exemplo, nada foi enviado.</p>}<form method="dialog"><button>Voltar ao exemplo</button></form></dialog>
    </>
  );
}
`;

/** As notícias ou receitas de exemplo que têm página própria. */
function enderecosDosTextos() {
  const artigos = join(SITE, "kest/artigos.ts");
  if (!existsSync(artigos)) return [];
  // Em outro processo: este guardaria a configuração do primeiro modelo para todos.
  const tipos = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", 'import { TIPOS } from "./app/sistemas/blog/regras.ts"; console.log(JSON.stringify(TIPOS))'], { cwd: SITE, encoding: "utf8" }));
  const de = Object.fromEntries(tipos.filter((t) => !t.semPagina).map((t) => [t.codigo, t.endereco]));
  return [...readFileSync(artigos, "utf8").matchAll(/tipo: "(\w+)", slug: "([^"]+)"/g)].flatMap(([, tipo, slug]) => (de[tipo] ? [`${de[tipo]}/${slug}`] : []));
}

/** Os produtos de exemplo de uma loja. Em outro processo, pelo mesmo motivo. */
const enderecosDosProdutos = () =>
  JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", 'const [{ PRODUTOS }, { LOJA }] = await Promise.all([import("./kest/produtos.ts"), import("./kest/config/loja.ts")]); console.log(JSON.stringify(PRODUTOS.map((p) => `${LOJA.endereco}/${p.slug}`)))'], { cwd: SITE, encoding: "utf8" }));
/** Na loja, o filtro mora no endereço e a sacola pergunta coisas ao servidor. No exemplo, o navegador faz os dois. */
function lojaSemServidor(id) {
  // Cada loja com a sua sacola: os exemplos moram no mesmo endereço.
  troca("app/sistemas/loja/sacola.ts", ['"kest:sacola"', `"kest:sacola:${id}"`]);
  // Os horários livres são os de hoje, e não os do dia em que o exemplo foi gravado.
  troca("app/sistemas/loja/site/sacola.tsx", ["loaderData: { ajustes: a, online, horas }", "loaderData: { ajustes: a, online }"], ["const [mudou, dizer]", "const [horas, marcarHoras] = useState<ReturnType<typeof janelas>>([]);\n  useEffect(() => marcarHoras(janelas(a, new Date())), [a]);\n  const [mudou, dizer]"]);
  const filtro = 'const { search } = useLocation();\n  const [aberta, abrir] = useState(false);\n  useEffect(() => abrir(true), []);\n  const u = new URLSearchParams(aberta ? search : "");\n  ';
  if (id === "loja-arara")
    troca(
      "app/paginas/roupas.tsx",
      ['import { Link } from "react-router";', 'import { useEffect, useState } from "react";\nimport { Link, useLocation } from "react-router";'],
      ["loaderData: { tipo, tam, roupas } }: Route.ComponentProps) {", `loaderData: { roupas: todas } }: Route.ComponentProps) {\n  ${filtro}const [tipo, tam] = [u.get("tipo") ?? "", u.get("tamanho") ?? ""];\n  const roupas = todas.filter((r) => (!tipo || r.categoria === tipo) && (!tam || tamanhos(r).includes(tam)));`],
    );
  const depois = "const [aberta, abrir] = useState(false);\n  useEffect(() => abrir(true), []);\n  const params = aberta ? naBarra : new URLSearchParams();";
  if (id === "loja-prateleira") {
    troca("app/paginas/produtos.tsx", ["import { Link, useSearchParams", 'import { useEffect, useState } from "react";\nimport { Link, useSearchParams'], ["const [params] = useSearchParams();", `const [naBarra] = useSearchParams();\n  ${depois}`], ["filtroDe(new URLSearchParams(location.search))", "filtroDe(new URLSearchParams())"], ["export const meta = ({ location }: Route.MetaArgs)", "export const meta = ()"]);
    troca("app/blocos/Busca.tsx", ["const [params] = useSearchParams();", `const [naBarra] = useSearchParams();\n  ${depois}`]);
    troca(
      "app/layout/Casca.tsx",
      ["import { Link, NavLink, Outlet,", 'import { useEffect, useState } from "react";\nimport { Link, NavLink, Outlet,'],
      ["const { ajustes, horas, alturas } = loaderData ?? { ajustes: null, horas: [], alturas: {} };", "const { ajustes, alturas } = loaderData ?? { ajustes: null, alturas: {} };\n  const [horas, marcarHoras] = useState<ReturnType<typeof janelas>>([]);\n  useEffect(() => marcarHoras(ajustes ? janelas(ajustes, new Date()) : []), [ajustes]);"],
    );
  }
  if (id === "loja-cesta") {
    troca("app/paginas/avulsos.tsx", ["import { Link, useSearchParams", 'import { useEffect, useState } from "react";\nimport { Link, useSearchParams'], ["const [params] = useSearchParams();", `const [naBarra] = useSearchParams();\n  ${depois}`], ["tipoDe(new URLSearchParams(location.search))", "tipoDe(new URLSearchParams())"], ["export const meta = ({ location }: Route.MetaArgs)", "export const meta = ()"], ['import type { Route } from "./+types/avulsos";\n', ""]);
    troca(
      "app/layout/Casca.tsx",
      ["import { Link, NavLink, Outlet,", 'import { useEffect, useState } from "react";\nimport { Link, NavLink, Outlet,'],
      ["return { itens: l.map(paraItem),", "return { ajustes, itens: l.map(paraItem),"],
      ["export default function Casca({ loaderData }: Route.ComponentProps) {", "export default function Casca({ loaderData }: Route.ComponentProps) {\n  const ajustes = loaderData?.ajustes;\n  const [horas, marcarHoras] = useState(loaderData?.horas ?? []);\n  useEffect(() => marcarHoras(ajustes ? janelas(ajustes, new Date()) : []), [ajustes]);"],
      ["horas={loaderData?.horas ?? []}", "horas={horas}"],
    );
  }
  if (id === "loja-ficha") {
    troca("app/paginas/fones.tsx", ['import { Link, useSearchParams', 'import { useEffect, useState } from "react";\nimport { Link, useSearchParams'], ["const [params, mudar] = useSearchParams();", `const [naBarra, mudar] = useSearchParams();\n  ${depois}`]);
    troca("app/blocos/Buscar.tsx", ["const [params] = useSearchParams();", `const [naBarra] = useSearchParams();\n  ${depois}`]);
    troca(
      "app/paginas/comparar.tsx",
      ["import { useEffect, useState }", "import { useEffect, useMemo, useState }"],
      ["import { Link, useNavigate }", "import { Link, useLocation, useNavigate }"],
      ["loaderData: { itens, escolhidos: l, sozinho } }: Route.ComponentProps) {", `loaderData: { itens, escolhidos: primeiros } }: Route.ComponentProps) {\n  ${filtro.replace("aberta, abrir", "lida, marcarLida").replace("abrir(true)", "marcarLida(true)").replace("aberta ?", "lida ?")}const com = u.get("com");\n  const sozinho = com === null;\n  const l = useMemo(() => (com === null ? primeiros : [...new Set(com.split(","))].flatMap((s) => itens.find((i) => i.slug === s) ?? []).slice(0, MAXIMO)), [com, itens, primeiros]);`],
      ["if (sozinho && marcados.length > 1)", "if (!lida) return;\n    if (sozinho && marcados.length > 1)"],
      ["}, [sozinho, l]);", "}, [lida, sozinho, l]);"],
    );
  }
}

export async function exemploDoLayout(m, para, { estilo }) {
  const { montar } = await import(pathToFileURL(join(BASE, "scripts/montar.mjs")).href);
  const endereco = `/modelos/${m.id}`;
  rmSync(SITE, { recursive: true, force: true });
  montar(SITE, { layout: m.id, sistemas: m.tipo === "portal" || m.tipo === "loja" ? ["novidades", ...(existsSync(join(BASE, "layouts", m.id, "config/formulario.ts")) ? ["formulario"] : [])] : [] });

  // O painel do cliente e os endereços do servidor não vão para o exemplo.
  const rotas = join(SITE, "app/routes.ts");
  writeFileSync(rotas, readFileSync(rotas, "utf8").replace(/  \/\/ `solta`:[\s\S]*(?=\] satisfies)/, ""));
  writeFileSync(join(SITE, "app/Exemplo.tsx"), moldura({ estilo: estilo.replace(/\s*\n\s*/g, ""), quero: `/briefing?tipo=${m.tipo}&visual=modelo&modelo=${m.id}`, nome: m.nome }));
  troca("app/root.tsx", ['import { Erro } from "./base/Erro";', 'import { Erro } from "./base/Erro";\nimport { Exemplo } from "./Exemplo";'], ["<Outlet />", "<Exemplo><Outlet /></Exemplo>"], ['href: "/favicon.svg"', 'href: "/favicon.svg?exemplo"']);
  troca("app/base/Erro.tsx", ['<a href="/" className="botao">', `<a href="${endereco}/" className="botao">`]);
  troca("app/base/seo.ts", ['{ tagName: "link", rel: "canonical", href: enderecoCompleto(caminho) },', ""], ['fora ? "noindex, nofollow" : "index, follow, max-image-preview:large"', '"noindex, nofollow"']);
  troca("vite.config.ts", ["defineConfig({", `defineConfig({\n  base: "${endereco}/",`]);
  // A página fica pronta uma vez só: a data de hoje envelheceria.
  if (m.id === "portal-capa") troca("app/blocos/Abertura.tsx", ["<p>{hoje}</p>", ""]);
  // O filtro mora no endereço e, no site pronto, quem o lê primeiro é o servidor. Aqui a página é um arquivo: o navegador lê depois de abrir.
  if (m.id === "portal-capa")
    troca("app/paginas/noticias.tsx", [
      "const [p, mudar] = useState({ q: d.q, ed: d.ed, b: d.b });",
      `const [p, mudar] = useState({ q: "", ed: "", b: "" });
  useEffect(() => {
    const u = new URLSearchParams(location.search);
    mudar({ q: u.get("q") ?? "", ed: u.get("assunto") ?? "", b: u.get("bairro") ?? "" });
  }, []);`,
    ]);
  if (m.id === "portal-linha")
    troca("app/paginas/noticias.tsx", [
      "const [p, mudar] = useState({ q: d.q, assunto: d.assunto });",
      `const [p, mudar] = useState({ q: "", assunto: "" });
  useEffect(() => {
    const u = new URLSearchParams(location.search);
    mudar({ q: u.get("q") ?? "", assunto: u.get("assunto") ?? "" });
  }, []);`,
    ]);
  if (m.id === "portal-revista") troca("app/paginas/reportagens.tsx", ["const [q, mudar] = useState(d.q);", `const [q, mudar] = useState("");\n  useEffect(() => mudar(new URLSearchParams(location.search).get("q") ?? ""), []);`]);
  if (m.id === "portal-placar") {
    troca("app/paginas/buscar.tsx", ["const [q, mudar] = useState(d.q);", `const [q, mudar] = useState("");\n  useEffect(() => mudar(new URLSearchParams(location.search).get("q") ?? ""), []);`]);
    troca("app/paginas/jogos.tsx", ['const pedida = Number(u.get("rodada"));', 'const [aberta, abrir] = useState(false);\n  useEffect(() => abrir(true), []);\n  const pedida = aberta ? Number(u.get("rodada")) : 0;'], ["import { useEffect, useRef }", "import { useEffect, useRef, useState }"]);
  }
  if (m.id === "portal-receitas")
    troca(
      "app/paginas/receitas.tsx",
      ["const { search, key } = useLocation();", "const { search, key } = useLocation();\n  const [aberta, abrir] = useState(false);\n  useEffect(() => abrir(true), []);"],
      ["<Lista key={key} busca={search}", '<Lista key={key + aberta} busca={aberta ? search : ""}'],
      ["const hora = HORAS.find((h) => h.codigo === f.hora);\n  return seo", "const hora = HORAS.find(() => false);\n  return seo"],
    );
  if (m.tipo === "loja") lojaSemServidor(m.id);
  const mais = [...enderecosDosTextos(), ...(m.tipo === "loja" ? enderecosDosProdutos() : []), ...(m.paginas ?? []).map(([, p]) => `/${p}`)];
  writeFileSync(
    join(SITE, "react-router.config.ts"),
    `import type { Config } from "@react-router/dev/config";
import { MAPA } from "./app/paginas/mapa.ts";
export default { ssr: true, basename: "${endereco}/", routeDiscovery: { mode: "initial" }, prerender: [...new Set([...MAPA.filter((p) => !p.includes("?")), ...${JSON.stringify(mais)}])] } satisfies Config;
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
