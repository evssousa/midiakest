// Acesso ao painel /admin. A conta principal nasce das variáveis de ambiente e passa a valer a do banco quando o dono
// muda o e-mail ou a senha em /admin/conta (`contaPrincipal`); os funcionários ficam no banco (equipe.server.ts).
//   ADMIN_EMAIL           e-mail de login
//   ADMIN_PASSWORD_HASH   hash scrypt da senha (gerado por `npm run admin:hash`, nunca a senha)
//   SESSION_SECRET        segredo que assina o cookie de sessão (32+ caracteres aleatórios)
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { createCookieSessionStorage, redirect } from "react-router";
import { acessosDe, FUNCAO_IDS, lerLista, TODOS, type Acesso } from "./acessos.ts";
import { gravarConfig, lerConfig, linhas, muda, temBanco } from "./db.server.ts";
import { EXIGIR, PRINCIPAL_2E, tem2e, usar2e } from "./duasetapas.server.ts";
import { erroConta } from "./pedidos.ts";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;

// ───────────── Senha ─────────────

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;

/**
 * Formato: scrypt:N:r:p:<salt base64>:<hash base64>
 * Sem "$": alguns painéis tratam "$algo" como variável e apagam o trecho. O formato antigo
 * (separado por "$") continua aceito.
 */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, KEYLEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt:${N}:${R}:${P}:${salt.toString("base64")}:${hash.toString("base64")}`;
}

function parseHash(stored: string) {
  const s = stored.trim();
  const parts = s.split(s.includes(":") ? ":" : "$");
  const [alg, n, r, p, salt, hash] = parts;
  if (parts.length !== 6 || alg !== "scrypt" || !Number(n) || !Number(r) || !Number(p) || !salt || !hash) return null;
  return { n: Number(n), r: Number(r), p: Number(p), salt, hash };
}

export async function verifyPassword(password: string, stored: string) {
  const parsed = parseHash(stored);
  if (!parsed) return false;
  const { n, r, p, salt, hash } = parsed;
  const expected = Buffer.from(hash, "base64");
  const got = await scrypt(password, Buffer.from(salt, "base64"), expected.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 });
  return got.length === expected.length && timingSafeEqual(got, expected);
}

// ───────────── Configuração ─────────────

export function adminConfig() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const hash = process.env.ADMIN_PASSWORD_HASH?.trim();
  const secret = process.env.SESSION_SECRET?.trim();
  // O que falta ou está inválido (só nomes, nunca valores) — mostrado na tela de login.
  const problems: string[] = [];
  if (!email) problems.push("ADMIN_EMAIL não encontrada");
  else if (!email.includes("@")) problems.push("ADMIN_EMAIL não parece um e-mail");
  if (!hash) problems.push("ADMIN_PASSWORD_HASH não encontrada");
  else if (!parseHash(hash)) problems.push("ADMIN_PASSWORD_HASH incompleta ou alterada (cole a linha inteira gerada pelo npm run admin:hash)");
  if (!secret) problems.push("SESSION_SECRET não encontrada");
  else if (secret.length < 32) problems.push("SESSION_SECRET curta demais (mín. 32 caracteres)");
  return { ready: problems.length === 0, problems, email, hash, secret };
}

/** Onde fica o acesso que o dono criou. Apagar esta linha do banco volta ao das variáveis (docs/equipe.md). */
export const PRINCIPAL = "acesso_principal";
interface Principal {
  email: string;
  hash: string;
  /** Muda a cada troca e encerra as outras sessões. 0: ainda é o acesso das variáveis. */
  v: number;
}
export async function contaPrincipal(): Promise<Principal> {
  const { email, hash } = adminConfig();
  return (temBanco() && (await lerConfig<Principal>(PRINCIPAL))) || { email: email!, hash: hash!, v: 0 };
}

/** `admin`: e-mail da conta principal. `f`: funcionário. `v`: versão da senha. `espera`: senha certa, falta o código; até quando vale. */
type SessionData = { admin: string; f: number; v: number; espera: number };
let storage: ReturnType<typeof createCookieSessionStorage<SessionData>> | undefined;
function sessions() {
  const { secret } = adminConfig();
  if (!secret) throw new Error("SESSION_SECRET não configurado");
  storage ??= createCookieSessionStorage<SessionData>({
    cookie: {
      name: "__midiakest_admin",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/", // "/admin" não serve: a navegação interna busca "/admin.data", fora desse caminho
      maxAge: 7 * 24 * 3600,
      secrets: [secret],
    },
  });
  return storage;
}

// ───────────── Limite de tentativas (por IP, em memória) ─────────────

const WINDOW_MS = 15 * 60_000;
const MAX_FAILS = 5;
const fails = new Map<string, number[]>();

export function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
}

export function loginBlocked(ip: string) {
  const now = Date.now();
  const list = (fails.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  fails.set(ip, list);
  return list.length >= MAX_FAILS;
}

export function registerFail(ip: string) {
  fails.set(ip, [...(fails.get(ip) ?? []), Date.now()]);
}

// ───────────── Sessão ─────────────

export async function abrirSessao(d: Partial<SessionData>) {
  const session = await sessions().getSession();
  for (const [k, v] of Object.entries(d)) session.set(k as keyof SessionData, v);
  return sessions().commitSession(session);
}

export async function login(request: Request, email: string, password: string): Promise<{ ok: true; cookie: string; codigo: boolean } | { ok: false; error: string }> {
  const cfg = adminConfig();
  if (!cfg.ready) return { ok: false, error: "Painel não configurado." };
  const ip = clientIp(request);
  if (loginBlocked(ip)) return { ok: false, error: "Muitas tentativas. Espere 15 minutos." };
  const e = email.trim().toLowerCase();
  const dono = await contaPrincipal();
  const principal = e === dono.email;
  const [f] = !principal && temBanco() ? await linhas("SELECT id, senha_hash, versao FROM funcionarios WHERE email = ? AND ativo = 1 AND senha_hash <> ''", [e]) : [];
  // Sempre calcula o hash (mesmo com e-mail errado) para não revelar pelo tempo de resposta.
  const passOk = await verifyPassword(password.slice(0, 200), f?.senha_hash ?? dono.hash);
  if (!passOk || !(principal || f)) {
    registerFail(ip);
    return { ok: false, error: "E-mail ou senha incorretos." };
  }
  fails.delete(ip);
  const dados: Partial<SessionData> = principal ? { admin: dono.email, v: dono.v } : { f: f.id, v: f.versao };
  // Se o banco não responde, o erro sobe: melhor não entrar do que entrar sem o código.
  if (temBanco() && (await tem2e(principal ? null : f.id))) return { ok: true, codigo: true, cookie: await abrirSessao({ ...dados, espera: Date.now() + 10 * 60_000 }) };
  if (!principal) await entrou(f.id);
  return { ok: true, codigo: false, cookie: await abrirSessao(dados) };
}
const entrou = (id: number) => muda("UPDATE funcionarios SET entrou_em = UTC_TIMESTAMP() WHERE id = ?", [id]);

/** Quem já acertou a senha e ainda deve o código. */
async function esperando(request: Request) {
  const cfg = adminConfig();
  if (!cfg.ready) return null;
  const s = await sessions().getSession(request.headers.get("Cookie"));
  if (!((s.get("espera") ?? 0) > Date.now())) return null;
  if (s.get("admin")) {
    const dono = await contaPrincipal();
    return s.get("admin") === dono.email && (s.get("v") ?? 0) === dono.v ? { id: null, dados: { admin: dono.email, v: dono.v } } : null;
  }
  const [f] = await linhas("SELECT id, versao FROM funcionarios WHERE id = ? AND versao = ? AND ativo = 1", [s.get("f") ?? 0, s.get("v") ?? 0]);
  return f ? { id: f.id as number, dados: { f: f.id as number, v: f.versao as number } } : null;
}
export const esperaCodigo = async (request: Request) => Boolean(await esperando(request));
/** Segunda etapa: o código do aplicativo ou um de emergência. */
export async function confirmarCodigo(request: Request, digitado: string): Promise<{ ok: true; cookie: string } | { ok: false; error: string }> {
  const e = await esperando(request);
  if (!e) return { ok: false, error: "O tempo acabou. Entre de novo com a senha." };
  // O limite é por conta: trocar de rede não dá mais tentativas.
  const chave = `2e:${e.id ?? 0}`;
  if (loginBlocked(chave)) return { ok: false, error: "Muitas tentativas. Espere 15 minutos." };
  if (!(await usar2e(e.id, digitado))) {
    registerFail(chave);
    return { ok: false, error: "Código incorreto. Confira no aplicativo e digite o que aparece agora." };
  }
  fails.delete(chave);
  if (e.id !== null) await entrou(e.id);
  return { ok: true, cookie: await abrirSessao(e.dados) };
}

export async function logout(request: Request) {
  const session = await sessions().getSession(request.headers.get("Cookie"));
  return sessions().destroySession(session);
}

/** A pessoa da agência que está usando o painel. */
export interface Quem {
  /** null: conta principal. */
  id: number | null;
  /** Vazio na conta principal. */
  nome: string;
  email: string;
  admin: boolean;
  acessos: Acesso[];
  /** A agência exige a confirmação em duas etapas e esta pessoa ainda não ligou: só a tela da conta abre. */
  falta2e?: boolean;
}
/** Como a pessoa é guardada em "responsável": a conta principal é 0. */
export const numeroDe = (q: Pick<Quem, "id">) => q.id ?? 0;

/** Quem está no painel, ou null. Lido do banco a cada pedido: bloquear ou mudar um acesso vale na hora. */
export async function quemE(request: Request): Promise<Quem | null> {
  const cookie = request.headers.get("Cookie");
  const cfg = adminConfig();
  if (!cfg.ready || !cookie?.includes("__midiakest_admin=")) return null;
  const s = await sessions().getSession(cookie);
  if (s.get("espera")) return null;
  if (s.get("admin")) {
    const dono = await contaPrincipal();
    if (s.get("admin") !== dono.email || (s.get("v") ?? 0) !== dono.v) return null;
    const l = temBanco() ? await linhas("SELECT chave FROM configuracoes WHERE chave IN (?, ?)", [EXIGIR, PRINCIPAL_2E]) : [];
    return { id: null, nome: "", email: dono.email, admin: true, acessos: TODOS, falta2e: l.length === 1 && l[0].chave === EXIGIR };
  }
  const id = s.get("f");
  if (!id || !temBanco()) return null;
  const [f] = await linhas("SELECT id, nome, email, funcoes, extras, duas_etapas IS NULL AND EXISTS (SELECT 1 FROM configuracoes WHERE chave = ?) AS falta FROM funcionarios WHERE id = ? AND versao = ? AND ativo = 1", [EXIGIR, id, s.get("v") ?? 0]);
  if (!f) return null;
  const funcoes = lerLista(FUNCAO_IDS, f.funcoes.split(","));
  return { id: f.id, nome: f.nome, email: f.email, admin: funcoes.includes("admin"), acessos: acessosDe(funcoes, lerLista(TODOS, f.extras.split(","))), falta2e: Boolean(f.falta) };
}

/** O dono muda o e-mail e a senha da conta principal. `nova` vazia: continua a mesma senha. */
export async function mudarPrincipal(request: Request, d: { email: string; atual: string; nova: string }): Promise<{ cookie: string } | { erro: string }> {
  const chave = "principal"; // por conta: trocar de rede não dá mais tentativas
  if (loginBlocked(chave)) return { erro: "Muitas tentativas. Espere 15 minutos." };
  const email = d.email.trim().toLowerCase().slice(0, 190);
  const erro = erroConta(d.nova ? { email, senha: d.nova } : { email });
  if (erro) return { erro };
  const dono = await contaPrincipal();
  if (!(await verifyPassword(d.atual.slice(0, 200), dono.hash))) {
    registerFail(chave);
    return { erro: "A senha atual não confere." };
  }
  if (email === dono.email && !d.nova) return { erro: "Escreva um e-mail ou uma senha diferente." };
  if ((await linhas("SELECT id FROM funcionarios WHERE email = ?", [email])).length) return { erro: "Este e-mail já é de alguém da equipe. Use outro." };
  const v = Date.now();
  await gravarConfig(PRINCIPAL, { email, hash: d.nova ? await hashPassword(d.nova) : dono.hash, v } satisfies Principal);
  fails.delete(chave);
  return { cookie: await abrirSessao({ admin: email, v }) };
}

/** Exige sessão no painel e, se pedido, um dos acessos. Toda página e ação do painel passa por aqui. Em ações (POST), confere também a origem. */
export async function exigir(request: Request, ...algum: Acesso[]): Promise<Quem> {
  const q = await quemE(request);
  if (!q) throw redirect("/admin/login");
  if (q.falta2e && !/^\/admin\/conta(\.data)?$/.test(new URL(request.url).pathname)) throw redirect("/admin/conta");
  if (request.method !== "GET" && !sameOrigin(request)) throw new Response("Origem inválida", { status: 403 });
  if (algum.length) conferir(q, ...algum);
  return q;
}
/** Para quem já passou por `exigir`: barra se não tiver nenhum destes acessos. */
export function conferir(q: Quem, ...algum: Acesso[]) {
  if (!algum.some((a) => q.acessos.includes(a))) throw new Response("Sem acesso", { status: 403 });
}
/** Só administradores: cuidar da equipe. Não é um acesso que se possa dar avulso, para ninguém aumentar os próprios acessos. */
export async function exigirAdmin(request: Request): Promise<Quem> {
  const q = await exigir(request);
  if (!q.admin) throw new Response("Sem acesso", { status: 403 });
  return q;
}

/** Formulário enviado do próprio site (o cookie SameSite=Lax já barra a maioria; isto fecha o resto). */
export function sameOrigin(request: Request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // navegadores antigos não mandam em POST do mesmo site
  const host = request.headers.get("X-Forwarded-Host") ?? request.headers.get("Host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
