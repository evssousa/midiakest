// Conexão com o MariaDB (DB_NAME/DB_USER). Datas entram e saem em UTC.
import { AsyncLocalStorage } from "node:async_hooks";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";

export const temBanco = () => Boolean(process.env.DB_NAME && process.env.DB_USER);

let pool: Pool | undefined;
export function db() {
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

const emCurso = new AsyncLocalStorage<PoolConnection>();
/** Tudo o que `linhas` e `muda` fizerem dentro da função vale junto ou não vale. Dentro de outra transação, entra nela. */
export async function transacao<T>(fn: () => Promise<T>): Promise<T> {
  if (emCurso.getStore()) return fn();
  const c = await db().getConnection();
  try {
    // Cada leitura vê o que já foi gravado: dois cliques ao mesmo tempo esperam um pelo outro em vez de dar erro.
    await c.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    await c.beginTransaction();
    const r = await emCurso.run(c, fn);
    await c.commit();
    return r;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

type Valor = string | number | null;
export const linhas = async (sql: string, v: Valor[] = []) => (await (emCurso.getStore() ?? db()).query<RowDataPacket[]>(sql, v))[0];
export const muda = async (sql: string, v: Valor[] = []) => (await (emCurso.getStore() ?? db()).query<ResultSetHeader>(sql, v))[0];
/** Como `muda`, mas aceita arquivos: os bytes vão direto, sem virar texto. */
export const gravaBytes = async (sql: string, v: (Valor | Buffer)[]) => (await (emCurso.getStore() ?? db()).execute<ResultSetHeader>(sql, v))[0];
/** Uma configuração guardada em JSON. null: ainda não existe. */
export async function lerConfig<T>(chave: string): Promise<T | null> {
  const [r] = await linhas("SELECT valor FROM configuracoes WHERE chave = ?", [chave]);
  return r ? JSON.parse(r.valor) : null;
}
export const gravarConfig = (chave: string, valor: unknown) => muda("INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", [chave, JSON.stringify(valor)]);
export const apagarConfig = (chave: string) => muda("DELETE FROM configuracoes WHERE chave = ?", [chave]);
export const iso = (d: unknown) => `${String(d).replace(" ", "T")}Z`;
