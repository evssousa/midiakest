// O que acontece sem ninguém abrir o painel. O servidor chama a cada 5 minutos (server-app.js).
import { garantirMensalidades } from "./contratacao.server.ts";
import { linhas, muda } from "./db.server.ts";
import { avisarCliente, emailLigado } from "./email.server.ts";
import { limparRegistros } from "./equipe.server.ts";
import { avisoAtraso, dataCurta, hoje, maisDias, multaDe } from "./financeiro.ts";
import { conferirPagamentos } from "./mercadopago.server.ts";
import { reais } from "./precos.ts";
import { registrarMudancas } from "./sites.server.ts";

/** Um e-mail 3 dias antes de vencer e outro quando atrasa. Sem e-mail configurado, nada é marcado como avisado. */
async function lembrar() {
  if (!emailLigado()) return;
  const dia = hoje();
  const l = await linhas(
    `SELECT c.*, b.protocolo, b.email FROM cobrancas c JOIN briefings b ON b.id = c.briefing_id WHERE c.status = 'aberta' AND c.informado_em IS NULL
       AND ((c.lembrete = 0 AND c.vencimento BETWEEN ? AND ?) OR (c.lembrete < 2 AND c.vencimento < ?)) LIMIT 50`,
    [dia, maisDias(dia, 3), dia],
  );
  for (const c of l) {
    const atrasou = c.vencimento < dia;
    if (!(await muda("UPDATE cobrancas SET lembrete = ? WHERE id = ? AND lembrete = ?", [atrasou ? 2 : 1, c.id, c.lembrete])).affectedRows) continue;
    const cob = { tipo: c.tipo, valor: c.valor, vencimento: c.vencimento, status: c.status, informadoEm: null };
    const valor = reais(c.valor + multaDe(cob, dia));
    const quando = dataCurta(c.vencimento);
    if (atrasou) await avisarCliente(c.email, `Pagamento atrasado: ${c.descricao}`, `O pagamento de ${valor} venceu em ${quando}. ${avisoAtraso(cob, dia)}`.trim(), `/cliente/financeiro/${c.id}`);
    else await avisarCliente(c.email, `Vence em ${quando}: ${c.descricao}`, `O pagamento de ${valor} vence em ${quando}.`, `/cliente/financeiro/${c.id}`);
  }
}

let rodando = false;
export async function rotina() {
  if (rodando) return;
  rodando = true;
  const partes: [string, () => Promise<void>][] = [["mensalidades", () => garantirMensalidades(true)], ["pagamentos", conferirPagamentos], ["sites", registrarMudancas], ["lembretes", lembrar], ["registros", limparRegistros]];
  try {
    // Uma parte com erro não impede as outras.
    for (const [nome, parte] of partes) await parte().catch((e: Error) => console.error(`[rotina] ${nome}:`, e.message));
  } finally {
    rodando = false;
  }
}
