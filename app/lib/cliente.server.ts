// Contas dos clientes: sessão, senha e links de uso único. Separado do acesso da agência (auth.server.ts).
import { createHash, randomBytes } from "node:crypto";
import { createCookieSessionStorage, redirect } from "react-router";
import { adminConfig, clientIp, hashPassword, loginBlocked, registerFail, sameOrigin, verifyPassword } from "./auth.server.ts";
import { iso, linhas, muda } from "./db.server.ts";
import { voltaSegura } from "./pedidos.ts";

export interface Cliente {
  id: number;
  nome: string;
  email: string;
  whatsapp: string;
}

// ───────────── Sessão ─────────────

type Sessao = { id: number; v: number };
let storage: ReturnType<typeof createCookieSessionStorage<Sessao>> | undefined;
function sessoes() {
  const { secret } = adminConfig();
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET não configurado");
  return (storage ??= createCookieSessionStorage<Sessao>({
    cookie: { name: "__midiakest_cliente", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 30 * 24 * 3600, secrets: [secret] },
  }));
}

async function abrir(id: number, v: number) {
  const s = await sessoes().getSession();
  s.set("id", id);
  s.set("v", v);
  return sessoes().commitSession(s);
}

/** Cliente da sessão, ou null. A versão confere com o banco: trocar a senha encerra os outros acessos. */
export async function clienteAtual(request: Request): Promise<Cliente | null> {
  const cookie = request.headers.get("Cookie");
  if (!cookie?.includes("__midiakest_cliente=")) return null;
  const s = await sessoes().getSession(cookie);
  const id = s.get("id");
  if (!id) return null;
  const [c] = await linhas("SELECT id, nome, email, whatsapp FROM clientes WHERE id = ? AND versao = ?", [id, s.get("v") ?? 0]);
  return c ? { id: c.id, nome: c.nome, email: c.email, whatsapp: c.whatsapp } : null;
}

export async function exigirCliente(request: Request): Promise<Cliente> {
  const c = await clienteAtual(request);
  if (!c) {
    const volta = voltaSegura(new URL(request.url).pathname.replace(/\.data$/, ""));
    throw redirect(`/cliente/entrar${volta === "/cliente" ? "" : `?volta=${encodeURIComponent(volta)}`}`);
  }
  if (request.method !== "GET") exigirOrigem(request);
  return c;
}

export function exigirOrigem(request: Request) {
  if (!sameOrigin(request)) throw new Response("Origem inválida", { status: 403 });
}

const limpaEmail = (e: string) => e.trim().toLowerCase();
// Conferido quando o e-mail não existe, para o tempo de resposta ser igual.
let falso: Promise<string> | undefined;

export async function entrar(request: Request, email: string, senha: string): Promise<{ cookie: string } | { erro: string }> {
  const chave = `cliente:${clientIp(request)}`;
  if (loginBlocked(chave)) return { erro: "Muitas tentativas. Espere 15 minutos." };
  const [c] = await linhas("SELECT id, senha_hash, versao FROM clientes WHERE email = ?", [limpaEmail(email)]);
  const ok = await verifyPassword(senha.slice(0, 200), c?.senha_hash ?? (await (falso ??= hashPassword(randomBytes(16).toString("hex")))));
  if (!c || !ok) {
    registerFail(chave);
    return { erro: "E-mail ou senha incorretos." };
  }
  return { cookie: await abrir(c.id, c.versao) };
}

export async function sair(request: Request) {
  return sessoes().destroySession(await sessoes().getSession(request.headers.get("Cookie")));
}

// ───────────── Conta ─────────────

/** Cria a conta e já entra. `existe`: o e-mail tem conta e a pessoa deve entrar com a senha dela. */
export async function criarConta(c: { nome: string; email: string; whatsapp: string; senha: string }): Promise<{ id: number; cookie: string } | { existe: true }> {
  try {
    const r = await muda("INSERT INTO clientes (nome, email, whatsapp, senha_hash, criado_em) VALUES (?,?,?,?,UTC_TIMESTAMP())", [c.nome, limpaEmail(c.email), c.whatsapp, await hashPassword(c.senha)]);
    return { id: r.insertId, cookie: await abrir(r.insertId, 1) };
  } catch (e) {
    if ((e as { code?: string }).code === "ER_DUP_ENTRY") return { existe: true };
    throw e;
  }
}

export const atualizarConta = (id: number, nome: string, whatsapp: string) => muda("UPDATE clientes SET nome = ?, whatsapp = ? WHERE id = ?", [nome, whatsapp, id]);

/** Grava a senha, encerra os outros acessos e invalida links de senha pendentes. Devolve o cookie novo. */
async function gravarSenha(id: number, senha: string) {
  await muda("UPDATE clientes SET senha_hash = ?, versao = versao + 1 WHERE id = ?", [await hashPassword(senha), id]);
  await muda("DELETE FROM links_acesso WHERE tipo = 'senha' AND cliente_id = ?", [id]);
  const [c] = await linhas("SELECT versao FROM clientes WHERE id = ?", [id]);
  return abrir(id, c.versao);
}

/** Confere a senha de quem já está dentro (troca de senha, assinatura). Devolve o erro, ou null. */
export async function conferirSenha(request: Request, id: number, atual: string): Promise<string | null> {
  const chave = `cliente:${clientIp(request)}`;
  if (loginBlocked(chave)) return "Muitas tentativas. Espere 15 minutos.";
  const [c] = await linhas("SELECT senha_hash FROM clientes WHERE id = ?", [id]);
  if (!c || !(await verifyPassword(atual.slice(0, 200), c.senha_hash))) {
    registerFail(chave);
    return "A senha não confere.";
  }
  return null;
}

export async function trocarSenha(request: Request, id: number, atual: string, nova: string): Promise<{ cookie: string } | { erro: string }> {
  const erro = await conferirSenha(request, id, atual);
  return erro ? { erro } : { cookie: await gravarSenha(id, nova) };
}

// ───────────── Links de uso único ─────────────

const hashDe = (t: string) => createHash("sha256").update(t).digest("hex");
async function novoLink(tipo: "convite" | "senha", alvo: number, horas: number) {
  const t = randomBytes(24).toString("base64url");
  const coluna = tipo === "convite" ? "briefing_id" : "cliente_id";
  await muda("DELETE FROM links_acesso WHERE expira_em < UTC_TIMESTAMP()");
  await muda(`INSERT INTO links_acesso (hash, tipo, ${coluna}, expira_em) VALUES (?, ?, ?, UTC_TIMESTAMP() + INTERVAL ? HOUR)`, [hashDe(t), tipo, alvo, horas]);
  return `/cliente/${tipo}/${t}`;
}
/** Caminho que liga o pedido a uma conta. Vale 7 dias. */
export const linkConvite = (briefingId: number) => novoLink("convite", briefingId, 7 * 24);
/** Caminho para criar uma senha nova. Vale 24 horas. */
export const linkSenha = (clienteId: number) => novoLink("senha", clienteId, 24);

export async function idPorEmail(email: string): Promise<number | null> {
  return (await linhas("SELECT id FROM clientes WHERE email = ?", [limpaEmail(email)]))[0]?.id ?? null;
}

export interface Convite {
  briefingId: number;
  protocolo: string;
  empresa: string;
  nome: string;
  email: string;
  whatsapp: string;
}
export async function lerConvite(token: string): Promise<Convite | null> {
  const [b] = await linhas(
    "SELECT b.id, b.protocolo, b.empresa, b.nome, b.email, b.whatsapp FROM links_acesso l JOIN briefings b ON b.id = l.briefing_id WHERE l.hash = ? AND l.tipo = 'convite' AND l.expira_em > UTC_TIMESTAMP() AND b.cliente_id IS NULL",
    [hashDe(token)],
  );
  return b ? { briefingId: b.id, protocolo: b.protocolo, empresa: b.empresa, nome: b.nome, email: b.email, whatsapp: b.whatsapp } : null;
}
/** Liga o pedido à conta. Só funciona enquanto ele não tem dono. */
export async function ligarPedido(briefingId: number, clienteId: number) {
  const r = await muda("UPDATE briefings SET cliente_id = ? WHERE id = ? AND cliente_id IS NULL", [clienteId, briefingId]);
  if (r.affectedRows) await muda("DELETE FROM links_acesso WHERE briefing_id = ?", [briefingId]);
  return r.affectedRows > 0;
}

export async function linkSenhaValido(token: string): Promise<number | null> {
  return (await linhas("SELECT cliente_id FROM links_acesso WHERE hash = ? AND tipo = 'senha' AND expira_em > UTC_TIMESTAMP()", [hashDe(token)]))[0]?.cliente_id ?? null;
}
export async function usarLinkSenha(token: string, senha: string): Promise<string | null> {
  const id = await linkSenhaValido(token);
  if (!id) return null;
  // Quem apaga o link é quem pode usá-lo: dois envios ao mesmo tempo não passam juntos.
  const r = await muda("DELETE FROM links_acesso WHERE hash = ?", [hashDe(token)]);
  return r.affectedRows ? gravarSenha(id, senha) : null;
}

// ───────────── Para a agência ─────────────

export async function listarClientes() {
  const l = await linhas("SELECT c.id, c.nome, c.email, c.whatsapp, c.criado_em, COUNT(b.id) AS pedidos FROM clientes c LEFT JOIN briefings b ON b.cliente_id = c.id GROUP BY c.id ORDER BY c.criado_em DESC, c.id DESC LIMIT 500");
  return l.map((c) => ({ id: c.id as number, nome: c.nome as string, email: c.email as string, whatsapp: c.whatsapp as string, pedidos: Number(c.pedidos), criadoEm: iso(c.criado_em) }));
}
/** Apaga a conta e os chamados. Os pedidos continuam no painel, sem dono. */
export const apagarCliente = (id: number) => muda("DELETE FROM clientes WHERE id = ?", [id]);
