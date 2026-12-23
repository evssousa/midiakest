// Sites de clientes ligados ao painel. Cada site pergunta ao painel se pode ficar no ar (docs/ecossistema.md).
import { createHash, randomBytes } from "node:crypto";
import { gravarAssinatura } from "./contratacao.server.ts";
import { mudarSituacao } from "./conversa.server.ts";
import { iso, linhas, muda, transacao } from "./db.server.ts";
import { avisarAgencia, avisarCliente } from "./email.server.ts";
import { DIAS_TOLERANCIA, HORAS_VOLTA, hoje, maisDias, proximoMes } from "./financeiro.ts";
import { pecasValidas } from "./pecas.ts";
import { criarBriefing } from "./store.server.ts";

export type Modo = "auto" | "ligado" | "desligado";
export interface Site {
  id: number;
  briefingId: number | null;
  protocolo: string;
  nome: string;
  endereco: string;
  modo: Modo;
  /** Há mensalidade que passou do prazo e o cliente não avisou que pagou. */
  atrasado: boolean;
  /** Se o site deve estar no ar agora. */
  ligado: boolean;
  vistoEm: string | null;
  /** O site perguntou ao painel nos últimos 10 minutos. Sem contato, ligar ou desligar não chega até ele. */
  conectado: boolean;
  /** Desde quando não responde. null: está respondendo. */
  caiuEm: string | null;
  criadoEm: string;
}

/** A regra inteira: a escolha da agência vale mais; no automático, quem decide é a mensalidade. */
export const deveFicarNoAr = (modo: Modo, atrasado: boolean) => modo === "ligado" || (modo === "auto" && !atrasado);

const hash = (chave: string) => createHash("sha256").update(chave).digest("hex");
const novaChave = () => `mk_${randomBytes(32).toString("base64url")}`;

/** O que só a agência vê. `pecas`: versões da Base Kest que o site informou (ver pecas.ts). */
export type SiteDaAgencia = Site & { pecas: string };
type Linha = SiteDaAgencia & { registrado: boolean; email: string; clienteId: number | null; falhas: number };
async function buscar(filtro: string, v: (string | number)[]): Promise<Linha[]> {
  const l = await linhas(
    `SELECT s.*, b.protocolo, b.email, b.cliente_id, EXISTS (SELECT 1 FROM cobrancas c WHERE c.briefing_id = s.briefing_id AND c.tipo = 'mensalidade' AND c.status = 'aberta' AND c.informado_em IS NULL AND c.vencimento < ?) AS atrasado,
       s.visto_em > UTC_TIMESTAMP() - INTERVAL 10 MINUTE AS conectado
     FROM sites s LEFT JOIN briefings b ON b.id = s.briefing_id WHERE ${filtro} ORDER BY s.nome, s.id`,
    [maisDias(hoje(), -DIAS_TOLERANCIA), ...v],
  );
  return l.map((s) => ({
    id: s.id, briefingId: s.briefing_id, protocolo: s.protocolo ?? "", nome: s.nome, endereco: s.endereco, modo: s.modo, atrasado: Boolean(s.atrasado), ligado: deveFicarNoAr(s.modo, Boolean(s.atrasado)),
    vistoEm: s.visto_em && iso(s.visto_em), conectado: Boolean(s.conectado), caiuEm: s.caiu_em && iso(s.caiu_em), criadoEm: iso(s.criado_em), registrado: Boolean(s.ligado), email: s.email ?? "", clienteId: s.cliente_id, falhas: s.falhas, pecas: s.pecas,
  }));
}
const publico = ({ registrado: _r, email: _e, clienteId: _c, falhas: _f, pecas: _p, ...s }: Linha): Site => s;
export const listarSites = async (): Promise<SiteDaAgencia[]> => (await buscar("1 = 1", [])).map((s) => ({ ...publico(s), pecas: s.pecas }));
export const sitesDoCliente = async (clienteId: number) => (await buscar("b.cliente_id = ?", [clienteId])).map(publico);
export const siteDoPedido = async (briefingId: number): Promise<Site | undefined> => (await buscar("s.briefing_id = ?", [briefingId])).map(publico)[0];

/** Pedidos de site cuidado que ainda não têm site ligado ao painel. */
export async function pedidosSemSite() {
  const l = await linhas(
    `SELECT b.id, b.protocolo, b.empresa FROM briefings b LEFT JOIN sites s ON s.briefing_id = b.id WHERE s.id IS NULL AND b.status <> 'cancelado'
       AND COALESCE((SELECT p.plano FROM propostas p WHERE p.briefing_id = b.id ORDER BY p.id DESC LIMIT 1), b.plano) <> 'entrega' ORDER BY b.id DESC LIMIT 200`,
  );
  return l.map((b) => ({ id: b.id as number, protocolo: b.protocolo as string, empresa: b.empresa as string }));
}

const registrar = (siteId: number, autor: "automatico" | "agencia", texto: string) => muda("INSERT INTO site_eventos (site_id, autor, texto, criado_em) VALUES (?,?,?,UTC_TIMESTAMP())", [siteId, autor, texto.slice(0, 400)]);
export async function eventosDosSites() {
  const l = await linhas("SELECT * FROM (SELECT e.*, ROW_NUMBER() OVER (PARTITION BY site_id ORDER BY id DESC) AS n FROM site_eventos e) x WHERE n <= 15 ORDER BY id DESC");
  return l.map((e) => ({ id: e.id as number, siteId: e.site_id as number, autor: e.autor as "automatico" | "agencia", texto: e.texto as string, criadoEm: iso(e.criado_em) }));
}

/** Cria o site e devolve a chave, que só aparece agora. null: o pedido já tem site. */
export async function criarSite(s: { briefingId: number | null; nome: string; endereco: string }): Promise<{ id: number; chave: string } | null> {
  const chave = novaChave();
  const r = await muda("INSERT INTO sites (briefing_id, nome, endereco, chave_hash, criado_em) VALUES (?,?,?,?,UTC_TIMESTAMP())", [s.briefingId, s.nome, s.endereco, hash(chave)]).catch((e) => {
    if (e.code === "ER_DUP_ENTRY") return null;
    throw e;
  });
  if (!r) return null;
  await registrar(r.insertId, "agencia", "Site ligado ao painel.");
  return { id: r.insertId, chave };
}
/**
 * Site que já existia antes do painel: entra na conta do cliente como Concluído, sem briefing, proposta nem termo.
 * Sem `mensal`, não há cobrança e ele só sai do ar se a agência tirar. null: o cliente não existe.
 */
export const adicionarExistente = (s: { clienteId: number; nome: string; endereco: string; tipo: string; mensal: { valor: number; dia: number } | null }) =>
  transacao(async () => {
    const [c] = await linhas("SELECT nome, email, whatsapp FROM clientes WHERE id = ?", [s.clienteId]);
    if (!c) return null;
    const b = await criarBriefing({ nome: c.nome, empresa: s.nome, whatsapp: c.whatsapp, email: c.email, tipo: s.tipo, plano: "gestao" }, { existente: "sim" }, null, s.clienteId);
    await mudarSituacao(b.id, "concluido", "agencia", "Site que já existia, adicionado ao painel.");
    if (s.mensal) await gravarAssinatura(b.id, { ...s.mensal, inicio: proximoMes() });
    const site = (await criarSite({ briefingId: b.id, nome: s.nome, endereco: s.endereco }))!;
    return { ...site, briefingId: b.id, protocolo: b.protocolo };
  });
/** A chave anterior para de valer na hora. */
export async function trocarChave(id: number): Promise<string | null> {
  const chave = novaChave();
  const r = await muda("UPDATE sites SET chave_hash = ?, visto_em = NULL WHERE id = ?", [hash(chave), id]);
  if (!r.affectedRows) return null;
  await registrar(id, "agencia", "Chave trocada.");
  return chave;
}
export const mudarEndereco = (id: number, endereco: string) => muda("UPDATE sites SET endereco = ? WHERE id = ?", [endereco, id]);
export const apagarSite = (id: number) => muda("DELETE FROM sites WHERE id = ?", [id]);

const PEDIDO: Record<Modo, string> = { auto: "Controle automático: a mensalidade decide.", ligado: "Mantido no ar pela agência, mesmo com atraso.", desligado: "Tirado do ar pela agência." };
export async function mudarModo(id: number, modo: Modo, motivo: string): Promise<boolean> {
  const r = await muda("UPDATE sites SET modo = ? WHERE id = ?", [modo, id]);
  if (!r.affectedRows) return false;
  await registrar(id, "agencia", [PEDIDO[modo], motivo && `Motivo: ${motivo}`].filter(Boolean).join(" "));
  await registrarMudancas();
  return true;
}

/** Anota no histórico e avisa o cliente quando um site muda de estado. O bloqueio não depende disto: ele é calculado a cada pergunta do site. */
export async function registrarMudancas() {
  for (const s of await buscar("1 = 1", [])) {
    if (s.ligado === s.registrado) continue;
    // Duas chamadas ao mesmo tempo: só uma anota.
    if (!(await muda("UPDATE sites SET ligado = ? WHERE id = ? AND ligado = ?", [Number(s.ligado), s.id, Number(!s.ligado)])).affectedRows) continue;
    const auto = s.modo === "auto";
    await registrar(s.id, "automatico", s.ligado ? "O site voltou ao ar." : auto ? `O site saiu do ar: mensalidade com mais de ${DIAS_TOLERANCIA} dias de atraso.` : "O site saiu do ar.");
    if (!s.email || !s.protocolo) continue;
    if (s.ligado) void avisarCliente(s, `Seu site voltou ao ar: ${s.nome}`, "O seu site está no ar de novo.", `/cliente/pedido/${s.protocolo}`);
    else if (auto) void avisarCliente(s, `Seu site saiu do ar: ${s.nome}`, `A mensalidade passou do prazo e o site saiu do ar. Depois do pagamento, ele volta em até ${HORAS_VOLTA} horas.`, "/cliente/financeiro");
    else void avisarCliente(s, `Seu site saiu do ar: ${s.nome}`, "O seu site está fora do ar. Se tiver dúvida, escreva nos recados do pedido.", `/cliente/pedido/${s.protocolo}`);
  }
}

/** Abre o endereço do site. Sem endereço, vale o contato com o painel. null: ainda não dá para saber. */
async function responde(s: Linha): Promise<boolean | null> {
  if (!s.endereco) return s.vistoEm ? s.conectado : null;
  try {
    const r = await fetch(s.endereco, { headers: { "User-Agent": "MidiaKest-Monitor" }, signal: AbortSignal.timeout(20_000) });
    void r.body?.cancel().catch(() => {});
    return r.status < 500;
  } catch {
    return false;
  }
}
/** A cada rotina (5 minutos): confere se cada site responde. Duas falhas seguidas são uma queda, e a agência é avisada. */
export async function vigiarSites() {
  await Promise.all(
    (await buscar("1 = 1", [])).map(async (s) => {
      // Tirado do ar por nós não é queda.
      if (!s.ligado) return muda("UPDATE sites SET falhas = 0, caiu_em = NULL WHERE id = ?", [s.id]);
      const ok = await responde(s);
      if (ok === null) return;
      await muda("INSERT INTO site_dias (site_id, dia, checagens, falhas) VALUES (?,?,1,?) ON DUPLICATE KEY UPDATE checagens = checagens + 1, falhas = falhas + VALUES(falhas)", [s.id, hoje(), Number(!ok)]);
      if (ok) {
        if ((await muda("UPDATE sites SET falhas = 0, caiu_em = NULL WHERE id = ? AND caiu_em IS NOT NULL", [s.id])).affectedRows) {
          await registrar(s.id, "automatico", "O site voltou a responder.");
          void avisarAgencia(`Voltou: ${s.nome}`, "O site está respondendo de novo.", "/admin/sites", "sites");
        } else if (s.falhas) await muda("UPDATE sites SET falhas = 0 WHERE id = ?", [s.id]);
        return;
      }
      await muda("UPDATE sites SET falhas = LEAST(falhas + 1, 200) WHERE id = ?", [s.id]);
      if (s.falhas + 1 >= 2 && (await muda("UPDATE sites SET caiu_em = UTC_TIMESTAMP() WHERE id = ? AND caiu_em IS NULL", [s.id])).affectedRows) {
        await registrar(s.id, "automatico", "O site parou de responder.");
        void avisarAgencia(`Site caído: ${s.nome}`, "Duas verificações seguidas sem resposta. Veja o servidor do site.", "/admin/sites", "sites");
      }
    }),
  );
}

/** Resposta para o site do cliente. Só diz se ele fica no ar: o motivo não sai do painel. null: chave desconhecida. `visitas`: quantas aberturas o site contou desde a última pergunta. `pecas`: versões da Base Kest; quem não informa fica como estava. */
export async function estadoPorChave(chave: string, visitas = 0, pecas = ""): Promise<{ ligado: boolean } | null> {
  if (!/^mk_[\w-]{43}$/.test(chave)) return null;
  const [s] = await buscar("s.chave_hash = ?", [hash(chave)]);
  if (!s) return null;
  await muda("UPDATE sites SET visto_em = UTC_TIMESTAMP(), pecas = ? WHERE id = ?", [pecasValidas(pecas) ? pecas : s.pecas, s.id]);
  if (Number.isInteger(visitas) && visitas > 0 && visitas <= 100_000) await muda("INSERT INTO site_dias (site_id, dia, visitas) VALUES (?,?,?) ON DUPLICATE KEY UPDATE visitas = visitas + VALUES(visitas)", [s.id, hoje(), visitas]);
  return { ligado: s.ligado };
}
