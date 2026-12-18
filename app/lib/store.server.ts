// Onde os briefings ficam guardados: MariaDB (DB_NAME/DB_USER) ou, só em desenvolvimento, data/briefings.json.
import { randomInt } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import type { Respostas, StatusId } from "./briefing";
import { normalizar, type Estimativa, type Precos } from "./precos";

export interface Briefing {
  id: number;
  protocolo: string;
  status: StatusId;
  nome: string;
  empresa: string;
  whatsapp: string;
  email: string;
  tipo: string;
  plano: string;
  respostas: Respostas;
  origem: Record<string, string>;
  /** O valor simulado que valia no envio. Vazio quando a simulação estava desligada. */
  estimativa?: Estimativa | null;
  notas: string;
  criadoEm: string;
}

const temBanco = () => Boolean(process.env.DB_NAME && process.env.DB_USER);
const usaArquivo = () => !temBanco() && process.env.NODE_ENV !== "production";

let pool: Pool | undefined;
function db() {
  if (!temBanco()) throw new Error("Banco não configurado (DB_NAME/DB_USER)");
  return (pool ??= mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: 4,
    charset: "utf8mb4",
    timezone: "Z",
    dateStrings: true,
  }));
}

const ARQ = "data/briefings.json";
const ARQ_PRECOS = "data/precos.json";
async function ler<T = Briefing[]>(arq = ARQ, vazio = [] as T): Promise<T> {
  try {
    return JSON.parse(await readFile(arq, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return vazio;
    throw e;
  }
}
async function gravar(l: unknown, arq = ARQ) {
  await mkdir("data", { recursive: true });
  await writeFile(`${arq}.tmp`, JSON.stringify(l, null, 2));
  await rename(`${arq}.tmp`, arq);
}

const linha = (r: RowDataPacket): Briefing => ({
  id: r.id,
  protocolo: r.protocolo,
  status: r.status,
  nome: r.nome,
  empresa: r.empresa,
  whatsapp: r.whatsapp,
  email: r.email,
  tipo: r.tipo,
  plano: r.plano,
  respostas: JSON.parse(r.respostas),
  origem: r.origem ? JSON.parse(r.origem) : {},
  estimativa: r.estimativa ? JSON.parse(r.estimativa) : null,
  notas: r.notas ?? "",
  criadoEm: `${String(r.criado_em).replace(" ", "T")}Z`,
});

// Sem letras e números que se confundem (0/O, 1/I).
const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const novoProtocolo = () => `MK${Array.from({ length: 6 }, () => ALFA[randomInt(ALFA.length)]).join("")}`;

export async function criarBriefing(r: Respostas, origem: Record<string, string>, estimativa: Estimativa | null): Promise<string> {
  const protocolo = novoProtocolo();
  const s = (k: string) => String(r[k] ?? "");
  const base = { protocolo, nome: s("nome"), empresa: s("empresa"), whatsapp: s("whatsapp"), email: s("email"), tipo: s("tipo"), plano: s("plano") };
  if (usaArquivo()) {
    const l = await ler();
    l.push({ ...base, id: Math.max(0, ...l.map((b) => b.id)) + 1, status: "novo", respostas: r, origem, estimativa, notas: "", criadoEm: new Date().toISOString() });
    await gravar(l);
    return protocolo;
  }
  await db().query(
    "INSERT INTO briefings (protocolo, nome, empresa, whatsapp, email, tipo, plano, respostas, origem, estimativa, criado_em) VALUES (?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP())",
    [protocolo, base.nome, base.empresa, base.whatsapp, base.email, base.tipo, base.plano, JSON.stringify(r), JSON.stringify(origem), estimativa && JSON.stringify(estimativa)],
  );
  return protocolo;
}

export async function listarBriefings(): Promise<Briefing[]> {
  if (usaArquivo()) return (await ler()).reverse();
  const [rows] = await db().query<RowDataPacket[]>("SELECT * FROM briefings ORDER BY criado_em DESC, id DESC LIMIT 500");
  return rows.map(linha);
}

export async function pegarBriefing(id: number): Promise<Briefing | undefined> {
  if (usaArquivo()) return (await ler()).find((b) => b.id === id);
  const [rows] = await db().query<RowDataPacket[]>("SELECT * FROM briefings WHERE id = ?", [id]);
  return rows[0] && linha(rows[0]);
}

export async function atualizarBriefing(id: number, status: StatusId, notas: string) {
  if (usaArquivo()) return gravar((await ler()).map((b) => (b.id === id ? { ...b, status, notas } : b)));
  await db().query("UPDATE briefings SET status = ?, notas = ? WHERE id = ?", [status, notas, id]);
}

export async function apagarBriefing(id: number) {
  if (usaArquivo()) return gravar((await ler()).filter((b) => b.id !== id));
  await db().query("DELETE FROM briefings WHERE id = ?", [id]);
}

// ───────────── Preços da simulação ─────────────

let guardado: { precos: Precos; ate: number } | undefined;

/** Lê a tabela (memória de 1 minuto). Se o banco falhar, o erro sobe: quem chama decide. */
export async function pegarPrecos(): Promise<Precos> {
  if (guardado && guardado.ate > Date.now()) return guardado.precos;
  let bruto: unknown;
  if (usaArquivo()) bruto = await ler<unknown>(ARQ_PRECOS, null);
  else {
    const [rows] = await db().query<RowDataPacket[]>("SELECT valor FROM configuracoes WHERE chave = 'precos'");
    bruto = rows[0] && JSON.parse(rows[0].valor);
  }
  const precos = normalizar(bruto);
  guardado = { precos, ate: Date.now() + 60_000 };
  return precos;
}

/** Só devolve a tabela quando a simulação está ligada. Nunca derruba a página: sem banco, o site segue sem simulação. */
export async function precosPublicos(): Promise<Precos | null> {
  try {
    const p = await pegarPrecos();
    return p.ativo ? p : null;
  } catch (err) {
    if (temBanco()) console.error("[precos] não leu a tabela:", (err as Error).message);
    return null;
  }
}

export async function gravarPrecos(p: Precos) {
  if (usaArquivo()) await gravar(p, ARQ_PRECOS);
  else await db().query("INSERT INTO configuracoes (chave, valor) VALUES ('precos', ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", [JSON.stringify(p)]);
  guardado = undefined;
}
