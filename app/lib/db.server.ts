// Conexão com o MariaDB (DB_NAME/DB_USER). Datas entram e saem em UTC.
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";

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

type Valor = string | number | null;
export const linhas = async (sql: string, v: Valor[] = []) => (await db().query<RowDataPacket[]>(sql, v))[0];
export const muda = async (sql: string, v: Valor[] = []) => (await db().query<ResultSetHeader>(sql, v))[0];
export const iso = (d: unknown) => `${String(d).replace(" ", "T")}Z`;
