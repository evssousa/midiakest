// Avisos no celular e no computador (notificação do navegador, Web Push). O texto vai cifrado até o aparelho da pessoa.
// Uma falha aqui nunca impede a ação: o registro já está no banco e aparece nos painéis.
import { createHash } from "node:crypto";
import webpush from "web-push";
import { acessosDe, FUNCAO_IDS, lerLista, TODOS, type Acesso } from "./acessos.ts";
import { lerConfig, linhas, muda, temBanco } from "./db.server.ts";
import { SITE } from "./site.ts";

type Chaves = { publicKey: string; privateKey: string };
let chaves: Promise<Chaves> | undefined;
/** Criadas na primeira vez e guardadas no banco: trocar as chaves derruba todos os aparelhos. */
async function buscarChaves(): Promise<Chaves> {
  const c = await lerConfig<Chaves>("push");
  if (c) return c;
  await muda("INSERT IGNORE INTO configuracoes (chave, valor) VALUES ('push', ?)", [JSON.stringify(webpush.generateVAPIDKeys())]);
  return (await lerConfig<Chaves>("push"))!;
}
const pegarChaves = () =>
  (chaves ??= buscarChaves().catch((e) => {
    chaves = undefined;
    throw e;
  }));
export const chavePublica = async () => (await pegarChaves()).publicKey;

// O servidor manda dados para o endereço que o navegador informou: só os serviços oficiais de aviso são aceitos.
const SERVICOS = /^https:\/\/([\w-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)\//;
// PUSH_TESTE só existe para os testes apontarem para um servidor simulado.
const aceito = (u: string) => u.length <= 1000 && (SERVICOS.test(u) || Boolean(process.env.PUSH_TESTE && u.startsWith(process.env.PUSH_TESTE)));
const hashDe = (u: string) => createHash("sha256").update(u).digest("hex");

export type Dono = { cliente: number } | { funcionario: number | null };
const lado = (d: Dono) => ("cliente" in d ? "cliente" : "agencia");

export async function ligarAparelho(d: Dono, s: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }): Promise<boolean> {
  const [u, p, a] = [s.endpoint, s.keys?.p256dh, s.keys?.auth];
  if (typeof u !== "string" || typeof p !== "string" || typeof a !== "string" || !aceito(u) || !/^[\w-]{80,100}={0,2}$/.test(p) || !/^[\w-]{20,30}={0,2}$/.test(a)) return false;
  await muda(
    `INSERT INTO aparelhos (lado, cliente_id, funcionario_id, endereco, endereco_hash, p256dh, auth, criado_em) VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE cliente_id = VALUES(cliente_id), funcionario_id = VALUES(funcionario_id), p256dh = VALUES(p256dh), auth = VALUES(auth)`,
    [lado(d), "cliente" in d ? d.cliente : null, "funcionario" in d ? d.funcionario : null, u, hashDe(u), p, a],
  );
  return true;
}
/** Sem conferir o dono: quem conhece o endereço do aparelho é o próprio aparelho. */
export const desligarAparelho = (l: "cliente" | "agencia", endpoint: string) => muda("DELETE FROM aparelhos WHERE lado = ? AND endereco_hash = ?", [l, hashDe(endpoint)]);

/** Ao sair da conta, este aparelho para de receber avisos dela. O endereço vem do formulário de sair (components/Painel.tsx). */
export async function desligarEste(request: Request, l: "cliente" | "agencia") {
  const e = String((await request.formData().catch(() => null))?.get("aparelho") ?? "");
  if (e) await desligarAparelho(l, e).catch((x) => console.error("[avisos]", x.message));
}

/** Para quem vai o aviso da agência: todos com o acesso ou, se o item tem responsável com aparelho ligado, só ele. "dono": a conta principal. */
export type Alvo = { cliente: number } | { acesso: Acesso; responsavel?: number | null } | { pessoa: number };

async function aparelhosDe(a: Alvo) {
  if ("cliente" in a) return linhas("SELECT * FROM aparelhos WHERE lado = 'cliente' AND cliente_id = ?", [a.cliente]);
  const l = await linhas("SELECT a.*, f.funcoes, f.extras FROM aparelhos a LEFT JOIN funcionarios f ON f.id = a.funcionario_id WHERE a.lado = 'agencia' AND (a.funcionario_id IS NULL OR f.ativo = 1)");
  const da = (n: number) => l.filter((x) => (x.funcionario_id ?? 0) === n);
  if ("pessoa" in a) return da(a.pessoa);
  if (typeof a.responsavel === "number" && da(a.responsavel).length) return da(a.responsavel);
  return l.filter((x) => x.funcionario_id === null || acessosDe(lerLista(FUNCAO_IDS, x.funcoes.split(",")), lerLista(TODOS, x.extras.split(","))).includes(a.acesso));
}

export interface Aviso {
  titulo: string;
  texto: string;
  caminho: string;
}
const curto = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 3).trimEnd()}...` : s);

export async function empurrar(a: Alvo, av: Aviso): Promise<number> {
  if (!temBanco()) return 0;
  try {
    const l = await aparelhosDe(a);
    if (!l.length) return 0;
    const { publicKey, privateKey } = await pegarChaves();
    const corpo = JSON.stringify({ titulo: curto(av.titulo.replace(/\s+/g, " "), 90), texto: curto(av.texto.replace(/\s+/g, " ").trim(), 180), caminho: av.caminho });
    const r = await Promise.all(
      l.map(async (x) => {
        try {
          const d = webpush.generateRequestDetails({ endpoint: x.endereco, keys: { p256dh: x.p256dh, auth: x.auth } }, corpo, { TTL: 3 * 24 * 3600, urgency: "high", vapidDetails: { subject: SITE.url, publicKey, privateKey } });
          const { "Content-Length": _t, ...headers } = d.headers as Record<string, string>;
          const res = await fetch(x.endereco, { method: "POST", headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, String(v)])), body: new Uint8Array(d.body as Buffer), redirect: "error", signal: AbortSignal.timeout(10_000) });
          // O aparelho desligou os avisos ou o navegador foi apagado.
          if (res.status === 404 || res.status === 410) await muda("DELETE FROM aparelhos WHERE id = ?", [x.id]);
          else if (!res.ok) console.error("[avisos] resposta", res.status);
          return res.ok;
        } catch (e) {
          console.error("[avisos] não enviado:", (e as Error).message);
          return false;
        }
      }),
    );
    return r.filter(Boolean).length;
  } catch (e) {
    console.error("[avisos]", (e as Error).message);
    return 0;
  }
}
