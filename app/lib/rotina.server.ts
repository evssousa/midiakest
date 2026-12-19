// O que acontece sem ninguém abrir o painel. O servidor chama a cada 5 minutos (server-app.js).
import { garantirMensalidades } from "./contratacao.server.ts";
import { linhas, muda } from "./db.server.ts";
import { avisarCliente, avisarPessoa, emailLigado } from "./email.server.ts";
import { limparRegistros } from "./equipe.server.ts";
import { avisoAtraso, dataCurta, hoje, maisDias, multaDe } from "./financeiro.ts";
import { conferirPagamentos } from "./mercadopago.server.ts";
import { reais } from "./precos.ts";
import { situacao } from "./pedidos.ts";
import { avisarRelatorios } from "./relatorio.server.ts";
import { registrarMudancas, vigiarSites } from "./sites.server.ts";

/** Um aviso 3 dias antes de vencer e outro quando atrasa. Para quem não tem e-mail nem aparelho ligado, nada é marcado como avisado. */
async function lembrar() {
  const dia = hoje();
  const l = await linhas(
    `SELECT c.*, b.protocolo, b.email, b.cliente_id FROM cobrancas c JOIN briefings b ON b.id = c.briefing_id WHERE c.status = 'aberta' AND c.informado_em IS NULL AND (? OR EXISTS (SELECT 1 FROM aparelhos a WHERE a.cliente_id = b.cliente_id))
       AND ((c.lembrete = 0 AND c.vencimento BETWEEN ? AND ?) OR (c.lembrete < 2 AND c.vencimento < ?)) LIMIT 50`,
    [Number(emailLigado()), dia, maisDias(dia, 3), dia],
  );
  for (const c of l) {
    const para = { email: c.email, clienteId: c.cliente_id };
    const atrasou = c.vencimento < dia;
    if (!(await muda("UPDATE cobrancas SET lembrete = ? WHERE id = ? AND lembrete = ?", [atrasou ? 2 : 1, c.id, c.lembrete])).affectedRows) continue;
    const cob = { tipo: c.tipo, valor: c.valor, vencimento: c.vencimento, status: c.status, informadoEm: null };
    const valor = reais(c.valor + multaDe(cob, dia));
    const quando = dataCurta(c.vencimento);
    if (atrasou) await avisarCliente(para, `Pagamento atrasado: ${c.descricao}`, `O pagamento de ${valor} venceu em ${quando}. ${avisoAtraso(cob, dia)}`.trim(), `/cliente/financeiro/${c.id}`);
    else await avisarCliente(para, `Vence em ${quando}: ${c.descricao}`, `O pagamento de ${valor} vence em ${quando}.`, `/cliente/financeiro/${c.id}`);
  }
}

/** No dia do prazo, avisa uma vez quem cuida do pedido, se a vez for da agência. */
async function lembrarPrazos() {
  for (const b of await linhas("SELECT id, empresa, status, responsavel, prazo FROM briefings WHERE responsavel IS NOT NULL AND prazo <= ? AND prazo_avisado IS NULL", [hoje()])) {
    if (situacao(b.status).vez !== "agencia") continue;
    if (!(await muda("UPDATE briefings SET prazo_avisado = ? WHERE id = ? AND prazo_avisado IS NULL", [hoje(), b.id])).affectedRows) continue;
    await avisarPessoa(b.responsavel, `Prazo: ${b.empresa}`, b.prazo < hoje() ? `O prazo era ${dataCurta(b.prazo)}.` : "O prazo deste pedido é hoje.", `/admin/briefing/${b.id}`);
  }
}

let rodando = false;
export async function rotina() {
  if (rodando) return;
  rodando = true;
  const partes: [string, () => Promise<void>][] = [["mensalidades", () => garantirMensalidades(true)], ["pagamentos", conferirPagamentos], ["sites", registrarMudancas], ["quedas", vigiarSites], ["lembretes", lembrar], ["prazos", lembrarPrazos], ["relatórios", avisarRelatorios], ["registros", limparRegistros]];
  try {
    // Uma parte com erro não impede as outras.
    for (const [nome, parte] of partes) await parte().catch((e: Error) => console.error(`[rotina] ${nome}:`, e.message));
  } finally {
    rodando = false;
  }
}
