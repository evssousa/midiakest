// Confirmação em duas etapas do painel: código de 6 números do aplicativo autenticador (TOTP, RFC 6238) e códigos de emergência.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { apagarConfig, gravarConfig, lerConfig, linhas, muda, transacao } from "./db.server.ts";

const ALFA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(b: Buffer) {
  let bits = "";
  for (const x of b) bits += x.toString(2).padStart(8, "0");
  return (bits.match(/.{1,5}/g) ?? []).map((x) => ALFA[parseInt(x.padEnd(5, "0"), 2)]).join("");
}
export function deBase32(s: string) {
  const bits = [...s].map((c) => ALFA.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((x) => parseInt(x, 2)));
}
export function codigo(segredo: string, passo: number) {
  const n = Buffer.alloc(8);
  n.writeBigUInt64BE(BigInt(passo));
  const h = createHmac("sha1", deBase32(segredo)).update(n).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
export const passoDe = (agora = Date.now()) => Math.floor(agora / 30_000);
const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
/** Aceita 30 segundos de diferença no relógio. Devolve o passo usado, ou null. */
export function confere(segredo: string, digitado: string, depoisDe = 0): number | null {
  const agora = passoDe();
  for (const p of [agora, agora - 1, agora + 1]) if (p > depoisDe && igual(codigo(segredo, p), digitado)) return p;
  return null;
}

// O segredo fica cifrado com o SESSION_SECRET: uma cópia do banco sozinha não gera códigos.
const chave = () => createHash("sha256").update(`2e:${process.env.SESSION_SECRET ?? ""}`).digest();
export function cifrar(s: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const d = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), d]).toString("base64");
}
export function decifrar(s: string) {
  const b = Buffer.from(s, "base64");
  const d = createDecipheriv("aes-256-gcm", chave(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

interface Guardado {
  segredo: string;
  /** SHA-256 dos códigos de emergência que ainda valem. */
  emergencia: string[];
  /** Último passo usado: o mesmo código não entra duas vezes. */
  passo: number;
}
const PRINCIPAL = "2e_principal";
const ler = async (id: number | null): Promise<Guardado | null> => {
  if (id === null) return lerConfig<Guardado>(PRINCIPAL);
  const [f] = await linhas("SELECT duas_etapas FROM funcionarios WHERE id = ? FOR UPDATE", [id]);
  return f?.duas_etapas ? JSON.parse(f.duas_etapas) : null;
};
const gravar = (id: number | null, g: Guardado) => (id === null ? gravarConfig(PRINCIPAL, g) : muda("UPDATE funcionarios SET duas_etapas = ? WHERE id = ?", [JSON.stringify(g), id]));
export const desligar2e = (id: number | null) => (id === null ? apagarConfig(PRINCIPAL) : muda("UPDATE funcionarios SET duas_etapas = NULL WHERE id = ?", [id]));
export const tem2e = async (id: number | null) => Boolean(await ler(id));

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const so = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const novoSegredo = () => base32(randomBytes(20));
export const enderecoApp = (segredo: string, email: string) => `otpauth://totp/${encodeURIComponent(`Mídia Kest:${email}`)}?secret=${segredo}&issuer=${encodeURIComponent("Mídia Kest")}`;

/** Liga depois de conferir um código do aplicativo. Devolve os códigos de emergência, que só aparecem agora. */
export async function ligar2e(id: number | null, segredo: string, digitado: string): Promise<string[] | null> {
  if (!/^[A-Z2-7]{32}$/.test(segredo)) return null;
  const passo = confere(segredo, digitado.replace(/\D/g, ""));
  if (!passo) return null;
  const codigos = Array.from({ length: 8 }, () => base32(randomBytes(5)).slice(0, 8));
  await gravar(id, { segredo: cifrar(segredo), emergencia: codigos.map(hash), passo });
  return codigos.map((c) => `${c.slice(0, 4)}-${c.slice(4)}`);
}
/** Confere o código do aplicativo ou um de emergência, que é gasto ao usar. */
export const usar2e = (id: number | null, digitado: string): Promise<boolean> =>
  transacao(async () => {
    if (id === null) await linhas("SELECT chave FROM configuracoes WHERE chave = ? FOR UPDATE", [PRINCIPAL]);
    const g = await ler(id);
    if (!g) return false;
    const d = so(digitado);
    if (/^\d{6}$/.test(d)) {
      const passo = confere(decifrar(g.segredo), d, g.passo);
      if (passo) await gravar(id, { ...g, passo });
      return Boolean(passo);
    }
    if (!g.emergencia.includes(hash(d))) return false;
    await gravar(id, { ...g, emergencia: g.emergencia.filter((x) => x !== hash(d)) });
    return true;
  });

export const EXIGIR = "2e_exigir";
export const PRINCIPAL_2E = PRINCIPAL;
