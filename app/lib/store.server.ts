// Onde os briefings ficam guardados: MariaDB (DB_NAME/DB_USER) ou, só em desenvolvimento, data/briefings.json.
import { randomInt } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import type { Respostas, StatusId } from "./briefing";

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
async function ler(): Promise<Briefing[]> {
  try {
    return JSON.parse(await readFile(ARQ, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}
async function gravar(l: Briefing[]) {
  await mkdir("data", { recursive: true });
  await writeFile(`${ARQ}.tmp`, JSON.stringify(l, null, 2));
  await rename(`${ARQ}.tmp`, ARQ);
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
  notas: r.notas ?? "",
  criadoEm: `${String(r.criado_em).replace(" ", "T")}Z`,
});

// Sem letras e números que se confundem (0/O, 1/I).
const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const novoProtocolo = () => `MK${Array.from({ length: 6 }, () => ALFA[randomInt(ALFA.length)]).join("")}`;

export async function criarBriefing(r: Respostas, origem: Record<string, string>): Promise<string> {
  const protocolo = novoProtocolo();
  const s = (k: string) => String(r[k] ?? "");
  const base = { protocolo, nome: s("nome"), empresa: s("empresa"), whatsapp: s("whatsapp"), email: s("email"), tipo: s("tipo"), plano: s("plano") };
  if (usaArquivo()) {
    const l = await ler();
    l.push({ ...base, id: Math.max(0, ...l.map((b) => b.id)) + 1, status: "novo", respostas: r, origem, notas: "", criadoEm: new Date().toISOString() });
    await gravar(l);
    return protocolo;
  }
  await db().query(
    "INSERT INTO briefings (protocolo, nome, empresa, whatsapp, email, tipo, plano, respostas, origem, criado_em) VALUES (?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP())",
    [protocolo, base.nome, base.empresa, base.whatsapp, base.email, base.tipo, base.plano, JSON.stringify(r), JSON.stringify(origem)],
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
