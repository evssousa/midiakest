// Servidor Express de produção. Carregado por server.js depois de definir NODE_ENV.
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import compression from "compression";
import express from "express";
import { createRequestHandler } from "@react-router/express";
import { dbConfigFromEnv, migrate } from "./db/migrate.mjs";

const PORT = Number(process.env.PORT || 3000);

async function prepareDatabase() {
  const db = dbConfigFromEnv();
  if (!db) {
    console.warn("[db] sem DB_NAME/DB_USER: o briefing NÃO é gravado e a área do cliente não abre");
    return;
  }
  try {
    const applied = await migrate(db);
    console.log(applied.length ? `[migrate] ${applied.length} aplicada(s): ${applied.join(", ")}` : "[migrate] banco atualizado");
  } catch (err) {
    console.error("[migrate] falhou:", err?.message ?? err);
  }
}

await prepareDatabase();

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", true);
// Domínio canônico sem www.
app.use((req, res, next) => {
  const host = req.headers.host ?? "";
  if (host.startsWith("www.")) return res.redirect(301, `https://${host.slice(4)}${req.originalUrl}`);
  next();
});
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
app.use(compression());
// Painéis e conversas: nada em cache e fora dos buscadores. Inclui os dados que a navegação interna busca (".data").
app.use((req, res, next) => {
  if (!/^\/(admin|cliente|conversa|assistente|avisos)(\/|\.|$)/.test(req.path)) return next();
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Cache-Control", "no-store");
  next();
});
// Modelos: páginas de exemplo com negócio inventado, fora dos buscadores.
app.use("/modelos/:id/", (_req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex");
  next();
});
// O exemplo de várias páginas usa endereços sem barra no fim: /modelos/x/equipe é o arquivo equipe.html.
app.get("/modelos/:id", (req, res, next) => (/^\/modelos\/[\w-]+$/.test(req.path) && existsSync(`build/client${req.path}/index.html`) ? res.redirect(301, `${req.path}/`) : next()));
// A pasta de mesmo nome (equipe/, especialidades/) esconderia o arquivo, então o .html é escolhido aqui.
app.use("/modelos", (req, _res, next) => {
  if (/^(\/[\w-]+){2,}$/.test(req.path) && existsSync(`build/client/modelos${req.path}.html`)) req.url = req.url.replace(req.path, `${req.path}.html`);
  next();
});
app.use("/modelos", express.static("build/client/modelos", { redirect: false, maxAge: "1h" }));
app.use("/assets", express.static("build/client/assets", { immutable: true, maxAge: "1y" }));
app.use(express.static("build/client", { redirect: false, maxAge: "1h" }));

const build = await import("./build/server/index.js");
app.use(createRequestHandler({ build, mode: process.env.NODE_ENV }));
process.env.ROTINA_SEGREDO = randomUUID();
app.listen(PORT, () => {
  console.log(`[midiakest] ouvindo na porta ${PORT}`);
  if (!dbConfigFromEnv()) return;
  // Mensalidades, conferência de pagamentos, sites e lembretes (app/lib/rotina.server.ts), sem depender de tarefa agendada.
  const rotina = () =>
    fetch(`http://127.0.0.1:${PORT}/api/rotina`, { method: "POST", headers: { "x-rotina": process.env.ROTINA_SEGREDO }, signal: AbortSignal.timeout(240_000) })
      .then((r) => r.ok || console.error("[rotina] resposta", r.status))
      .catch((e) => console.error("[rotina]", e.message));
  setTimeout(rotina, 5000);
  setInterval(rotina, 5 * 60_000);
});
