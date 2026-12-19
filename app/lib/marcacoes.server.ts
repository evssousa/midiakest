// Comentários do cliente presos a um ponto do protótipo (docs/prototipo.md).
import { linhas, muda, transacao } from "./db.server.ts";
import { mudarSituacao } from "./conversa.server.ts";
import type { Marcacao } from "./marcacoes.ts";

const MAX = 100;

export async function marcacoesDo(briefingId: number): Promise<Marcacao[]> {
  const l = await linhas("SELECT * FROM marcacoes WHERE briefing_id = ? ORDER BY id", [briefingId]);
  return l.map((m, i) => ({ id: m.id, n: i + 1, caminho: m.caminho, seletor: m.seletor, trecho: m.trecho, rx: Number(m.rx), ry: Number(m.ry), largura: m.largura, texto: m.texto, enviada: Boolean(m.enviada), feita: Boolean(m.feita) }));
}

/** O ponto vem do protótipo, pelo navegador: tudo é conferido antes de gravar. */
export async function marcar(briefingId: number, f: FormData): Promise<string | null> {
  const s = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  const num = (k: string) => Number(f.get(k));
  const texto = s("texto", 2000);
  const [caminho, seletor] = [s("caminho", 500), s("seletor", 600)];
  if (!texto) return "Escreva o que você quer mudar neste ponto.";
  if (!/^\/(?!\/)/.test(caminho) || !seletor || ![num("rx"), num("ry")].every((n) => n >= 0 && n <= 1) || !(num("largura") > 0 && num("largura") < 20_000)) return "Toque de novo no ponto do site e tente outra vez.";
  return transacao(async () => {
    const [b] = await linhas("SELECT status FROM briefings WHERE id = ? FOR UPDATE", [briefingId]);
    if (b?.status !== "feedback") return "Este protótipo já foi respondido.";
    if (Number((await linhas("SELECT COUNT(*) AS n FROM marcacoes WHERE briefing_id = ?", [briefingId]))[0].n) >= MAX) return `Cada pedido aceita até ${MAX} comentários. Envie os ajustes e escreva o resto nos recados.`;
    await muda("INSERT INTO marcacoes (briefing_id, caminho, seletor, trecho, rx, ry, largura, texto, criado_em) VALUES (?,?,?,?,?,?,?,?,UTC_TIMESTAMP())", [briefingId, caminho, seletor, s("trecho", 160), num("rx"), num("ry"), Math.round(num("largura")), texto]);
    return null;
  });
}
/** Só os que ainda não foram enviados. */
export const apagarMarcacao = (briefingId: number, id: number) => muda("DELETE FROM marcacoes WHERE id = ? AND briefing_id = ? AND enviada = 0", [id, briefingId]);
export const resolverMarcacao = (briefingId: number, id: number, feita: boolean) => muda("UPDATE marcacoes SET feita = ? WHERE id = ? AND briefing_id = ? AND enviada = 1", [Number(feita), id, briefingId]);

/** Envia os comentários como pedido de ajustes. Devolve o texto enviado, ou o erro. */
export const enviarMarcacoes = (briefingId: number, recado: string): Promise<{ texto: string } | { erro: string }> =>
  transacao(async () => {
    const novas = (await marcacoesDo(briefingId)).filter((m) => !m.enviada);
    if (!novas.length) return { erro: "Toque em um ponto do site e escreva o primeiro comentário." };
    const resumo = [novas.length === 1 ? "1 comentário em cima do protótipo:" : `${novas.length} comentários em cima do protótipo:`, ...novas.map((m) => `${m.n}. ${m.texto}`), recado.trim() && `\n${recado.trim()}`].filter(Boolean).join("\n");
    const texto = resumo.length > 4000 ? `${resumo.slice(0, 3990)}...` : resumo;
    if (!(await mudarSituacao(briefingId, "ajustes", "cliente", texto, "feedback"))) return { erro: "Este protótipo já foi respondido." };
    await muda("UPDATE marcacoes SET enviada = 1 WHERE briefing_id = ?", [briefingId]);
    return { texto };
  });
