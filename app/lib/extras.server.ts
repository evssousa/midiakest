// Extras com preço: o cliente escolhe, a cobrança nasce na hora e, depois de paga, vira tarefa no pedido.
import { cancelarCobranca, cobrancaAvulsa, contratoDe, lerContratacao } from "./contratacao.server.ts";
import { iso, linhas, muda, transacao } from "./db.server.ts";
import { avisarAgencia } from "./email.server.ts";
import { hoje, maisDias, type CobrancaStatus } from "./financeiro.ts";

export interface Extra {
  id: number;
  nome: string;
  descricao: string;
  valor: number;
  ativo: boolean;
}
export async function listarExtras(soAtivos = false): Promise<Extra[]> {
  return (await linhas(`SELECT * FROM extras ${soAtivos ? "WHERE ativo = 1" : ""} ORDER BY nome, id`)).map((e) => ({ id: e.id, nome: e.nome, descricao: e.descricao, valor: e.valor, ativo: Boolean(e.ativo) }));
}
/** id 0 cria. */
export const salvarExtra = (e: Extra) =>
  e.id
    ? muda("UPDATE extras SET nome = ?, descricao = ?, valor = ?, ativo = ? WHERE id = ?", [e.nome, e.descricao, e.valor, Number(e.ativo), e.id])
    : muda("INSERT INTO extras (nome, descricao, valor, ativo) VALUES (?,?,?,?)", [e.nome, e.descricao, e.valor, Number(e.ativo)]);
export const apagarExtra = (id: number) => muda("DELETE FROM extras WHERE id = ?", [id]);

export interface ExtraPedido {
  id: number;
  nome: string;
  detalhes: string;
  valor: number;
  cobrancaId: number;
  status: CobrancaStatus;
  informado: boolean;
  feitoEm: string | null;
}
export async function extrasDoPedido(briefingId: number): Promise<ExtraPedido[]> {
  const l = await linhas("SELECT x.*, c.valor, c.status, c.informado_em FROM extra_pedidos x JOIN cobrancas c ON c.id = x.cobranca_id WHERE x.briefing_id = ? AND c.status <> 'cancelada' ORDER BY x.id DESC", [briefingId]);
  return l.map((x) => ({ id: x.id, nome: x.nome, detalhes: x.detalhes, valor: x.valor, cobrancaId: x.cobranca_id, status: x.status, informado: Boolean(x.informado_em), feitoEm: x.feito_em && iso(x.feito_em) }));
}

/** `valorVisto` é o preço que estava na tela: se mudou, a pessoa confere de novo antes de aceitar. */
export const pedirExtra = (briefingId: number, extraId: number, valorVisto: number, detalhes: string, codigo: string): Promise<{ cobrancaId: number; nome: string } | { erro: string }> =>
  transacao(async () => {
    if (!/^[0-9a-f]{16}$/.test(codigo)) return { erro: "Atualize a página e tente de novo." };
    const [b] = await linhas("SELECT status FROM briefings WHERE id = ? FOR UPDATE", [briefingId]);
    if (!b || b.status === "cancelado" || !(await contratoDe(briefingId))) return { erro: "Os extras ficam disponíveis depois de assinar o termo de trabalho." };
    const [e] = await linhas("SELECT * FROM extras WHERE id = ? AND ativo = 1", [extraId]);
    if (!e) return { erro: "Este extra não está mais disponível. Atualize a página." };
    if (e.valor !== valorVisto) return { erro: "O valor deste extra mudou. Confira o novo valor antes de pedir." };
    const cobrancaId = await cobrancaAvulsa(briefingId, codigo, { descricao: `Extra: ${e.nome}`, valor: e.valor, vencimento: maisDias(hoje(), (await lerContratacao()).diasParcela) });
    if (!cobrancaId) return { erro: "Este extra já foi pedido. Atualize a página." };
    await muda("INSERT INTO extra_pedidos (briefing_id, cobranca_id, nome, detalhes, criado_em) VALUES (?,?,?,?,UTC_TIMESTAMP())", [briefingId, cobrancaId, e.nome, detalhes.trim().slice(0, 2000)]);
    return { cobrancaId, nome: e.nome };
  });

/** O cliente só desiste enquanto não pagou. */
export async function desistirExtra(briefingId: number, id: number): Promise<boolean> {
  const x = (await extrasDoPedido(briefingId)).find((e) => e.id === id);
  if (!x || x.status !== "aberta" || x.informado) return false;
  if ((await linhas("SELECT 1 FROM pagamentos_mp WHERE cobranca_id = ? AND status = 'aberto' AND expira_em > UTC_TIMESTAMP() LIMIT 1", [x.cobrancaId])).length) return false;
  return cancelarCobranca(x.cobrancaId, briefingId);
}
export const concluirExtra = async (briefingId: number, id: number) =>
  (await muda("UPDATE extra_pedidos x JOIN cobrancas c ON c.id = x.cobranca_id SET x.feito_em = UTC_TIMESTAMP() WHERE x.id = ? AND x.briefing_id = ? AND x.feito_em IS NULL AND c.status = 'paga'", [id, briefingId])).affectedRows > 0;

/** Depois de um pagamento confirmado: se era um extra, avisa quem desenvolve. */
export async function avisarExtraPago(cobrancaId: number) {
  const [x] = await linhas("SELECT x.nome, b.id, b.empresa, b.responsavel FROM extra_pedidos x JOIN briefings b ON b.id = x.briefing_id WHERE x.cobranca_id = ?", [cobrancaId]);
  if (x) void avisarAgencia(`Extra para fazer: ${x.nome}`, `${x.empresa} já pagou. Os detalhes estão no pedido.`, `/admin/briefing/${x.id}`, "desenvolver", x.responsavel);
}
