// O que espera por uma pessoa da agência, juntando pedidos, pagamentos, ajuda e sites. Cada um recebe só o que pode abrir.
import { ehComigo } from "./acessos.ts";
import { numeroDe, type Quem } from "./auth.server.ts";
import { lerContratacao, propostasVencidas, todasCobrancas } from "./contratacao.server.ts";
import { todosChamados } from "./conversa.server.ts";
import { colegas } from "./equipe.server.ts";
import { dataCurta, hoje, situacaoCobranca } from "./financeiro.ts";
import { problemasDePagamento } from "./mercadopago.server.ts";
import { agora } from "./passo.ts";
import { situacao } from "./pedidos.ts";
import { estimativaCurta, reais } from "./precos.ts";
import { listarSites } from "./sites.server.ts";
import { listarBriefings } from "./store.server.ts";

/** Todos os pedidos, com o que cada um tem para esta pessoa. */
export async function pedidosPara(eu: Quem) {
  const pode = (a: Quem["acessos"][number]) => eu.acessos.includes(a);
  const valores = pode("propostas") || pode("financeiro");
  const [lista, equipe] = await Promise.all([listarBriefings(), colegas()]);
  return lista.map(({ id, status, nome, empresa, tipo, plano, criadoEm, origem, estimativa, novas, responsavel, prazo, extras }) => {
    const nossa = situacao(status).vez === "agencia";
    return {
      id, status, nome, empresa, tipo, criadoEm,
      novas: pode("recados") ? novas : 0,
      extras: pode("desenvolver") ? extras : 0,
      // Com uma pessoa escolhida, o pedido espera por ela; sem ninguém, por quem tem a função.
      comigo: nossa && (responsavel === null ? ehComigo(status, eu.acessos) : responsavel === numeroDe(eu)),
      com: responsavel === numeroDe(eu) ? "você" : (equipe.find((c) => c.id === responsavel)?.nome ?? ""),
      prazo: nossa ? prazo : "",
      atrasado: nossa && prazo !== "" && prazo < hoje(),
      valor: valores && estimativa ? estimativaCurta(estimativa, plano) : "",
      campanha: origem.utm_campaign ?? origem.utm_source ?? origem.referencia ?? "",
    };
  });
}

export interface Espera {
  chave: string;
  tipo: "Pedido" | "Pagamento" | "Ajuda" | "Site" | "Termo";
  titulo: string;
  texto: string;
  botao: string;
  to: string;
  /** Passou da hora: vai para o começo da lista. */
  urgente?: string;
}
export async function filaDe(eu: Quem): Promise<{ fila: Espera[]; comCliente: number; comEquipe: number }> {
  const pode = (a: Quem["acessos"][number]) => eu.acessos.includes(a);
  const [pedidos, chamados, cobrancas, problemas, sites, vencidas, termo] = await Promise.all([
    pedidosPara(eu),
    todosChamados(),
    pode("financeiro") ? todasCobrancas() : [],
    pode("financeiro") ? problemasDePagamento() : [],
    pode("sites") ? listarSites() : [],
    pode("propostas") ? propostasVencidas() : ([] as number[]),
    pode("ajustes") ? lerContratacao() : null,
  ]);
  const fila: Espera[] = [];

  const semTermo = termo && !termo.liberado ? pedidos.filter((b) => b.status === "assinatura") : [];
  if (semTermo.length) fila.push({ chave: "termo", tipo: "Termo", titulo: semTermo.length === 1 ? semTermo[0].empresa : `${semTermo.length} clientes`, texto: "Aceitou a proposta e espera o termo de trabalho para assinar.", botao: "Liberar o termo", to: "/admin/ajustes?parte=termo" });

  for (const b of pedidos) {
    const aqui = `/admin/briefing/${b.id}`;
    const vencida = vencidas.includes(b.id) && b.status === "proposta";
    const partes = [
      b.novas > 0 && (b.novas === 1 ? "1 recado novo do cliente" : `${b.novas} recados novos do cliente`),
      b.extras > 0 && (b.extras === 1 ? "1 extra pago para fazer" : `${b.extras} extras pagos para fazer`),
    ].filter(Boolean);
    if (!b.comigo && !vencida && !partes.length) continue;
    // Só recado: o botão abre a conversa.
    const soRecado = !b.comigo && !vencida && !b.extras;
    fila.push({
      chave: `p${b.id}`, tipo: "Pedido", titulo: b.empresa,
      texto: [vencida ? "A proposta venceu sem resposta" : b.comigo && agora(b.status).titulo, ...partes, b.comigo && b.prazo && !b.atrasado && `Prazo: ${dataCurta(b.prazo)}`].filter(Boolean).join(". ") + ".",
      botao: soRecado ? "Ler e responder" : "Abrir o pedido", to: soRecado ? `${aqui}/recados` : aqui,
      urgente: b.comigo && b.atrasado ? `Atrasado desde ${dataCurta(b.prazo)}` : undefined,
    });
  }

  for (const c of cobrancas) {
    const s = situacaoCobranca(c);
    if (c.status !== "aberta" || !(c.informadoEm || s.alerta)) continue;
    fila.push({
      chave: `c${c.id}`, tipo: "Pagamento", titulo: c.empresa,
      texto: c.informadoEm ? `O cliente avisou que pagou ${reais(c.valor + c.multa)} (${c.descricao}). Veja se o dinheiro entrou.` : `${c.descricao}, de ${reais(c.valor + c.multa)}. Mande um lembrete.`,
      botao: c.informadoEm ? "Conferir pagamento" : "Cobrar", to: `/admin/briefing/${c.briefingId}/contratacao?parte=cobrancas`,
      urgente: c.informadoEm ? undefined : `Atrasado desde ${dataCurta(c.vencimento)}`,
    });
  }
  for (const p of problemas) fila.push({ chave: `m${p.id}`, tipo: "Pagamento", titulo: "Pagamento para conferir", texto: p.texto, botao: "Abrir pagamentos", to: "/admin/financeiro", urgente: "Precisa de você" });

  for (const h of chamados) {
    const meu = h.responsavel === numeroDe(eu);
    if (h.status !== "aberto" || !(meu || (pode("chamados") && h.responsavel === null))) continue;
    fila.push({ chave: `h${h.id}`, tipo: "Ajuda", titulo: h.assunto, texto: `De ${h.cliente}${h.empresa ? `, ${h.empresa}` : ""}.`, botao: "Responder", to: `/admin/chamados/${h.id}` });
  }

  for (const s of sites) {
    // Site que nunca conectou ainda está sendo ligado: não é um problema.
    if (!s.caiuEm && (s.conectado || !s.vistoEm)) continue;
    fila.push({ chave: `s${s.id}`, tipo: "Site", titulo: s.nome, texto: s.caiuEm ? "O site não está abrindo." : "O site perdeu o contato com o painel.", botao: "Abrir em Sites", to: "/admin/sites", urgente: "Com problema" });
  }
  return {
    fila: fila.sort((a, b) => Number(Boolean(b.urgente)) - Number(Boolean(a.urgente))),
    comCliente: pedidos.filter((b) => situacao(b.status).vez === "cliente").length,
    comEquipe: pedidos.filter((b) => situacao(b.status).vez === "agencia" && !b.comigo).length,
  };
}
