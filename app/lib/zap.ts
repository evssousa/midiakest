// Mensagens que a agência manda pelo WhatsApp, já escritas. Nada é enviado sozinho: o botão abre a conversa e a pessoa confere.
import { dataCurta } from "./financeiro.ts";

/** A conversa com alguém. Número brasileiro sem o 55 ganha o 55; sem número, o WhatsApp deixa escolher a conversa. */
export const zapPara = (telefone: string, texto: string) => {
  const n = telefone.replace(/\D/g, "").replace(/^0+/, "");
  return `https://wa.me/${n && n.length <= 11 && !telefone.trim().startsWith("+") ? `55${n}` : n}?text=${encodeURIComponent(texto)}`;
};

interface Para {
  nome: string;
  empresa: string;
}
const ola = (nome: string) => `Olá, ${nome.trim().split(/\s+/)[0]}! Aqui é da Mídia Kest.`;

/** O que falta o cliente fazer em cada situação. Situação fora da lista: aviso geral, com o endereço do pedido. */
const POR_SITUACAO: Record<string, string> = {
  proposta: "A proposta para {empresa} está pronta. Leia com calma e responda por este link:",
  assinatura: "Falta assinar o termo de trabalho para o projeto de {empresa} começar. É por este link:",
  parcela1: "O projeto de {empresa} começa assim que a primeira parcela for paga. O pagamento é por este link:",
  feedback: "A prévia do site de {empresa} está pronta para você ver. Abra este link e aprove ou peça mudanças:",
  parcela2: "Você aprovou o site de {empresa}. Falta a segunda parcela para a entrega. O pagamento é por este link:",
  concluido: "O projeto de {empresa} está pronto! Os detalhes estão neste link:",
};
export const zapSituacao = (p: Para, status: string, link: string) => `${ola(p.nome)} ${(POR_SITUACAO[status] ?? "O pedido de {empresa} pode ser acompanhado por este link:").replace("{empresa}", p.empresa)} ${link}`;

/** Quem ainda não tem conta: o link cria a conta e abre o pedido. */
export const zapAcesso = (p: Para, status: string, link: string) => `${zapSituacao(p, status, link)}\n\nAo abrir, crie a sua senha. O link vale 7 dias.`;
export const zapSenha = (nome: string, link: string) => `${ola(nome)} Para criar uma senha nova, abra este link: ${link}\n\nEle vale 24 horas e funciona uma vez.`;

const valorDe = (centavos: number) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function zapCobranca(p: Para, c: { descricao: string; valor: number; multa: number; vencimento: string }, hoje: string, link: string) {
  const total = valorDe(c.valor + c.multa);
  const o = c.vencimento < hoje ? `O pagamento "${c.descricao}", de ${total}, venceu em ${dataCurta(c.vencimento)}.` : `O pagamento "${c.descricao}", de ${total}, vence ${c.vencimento === hoje ? "hoje" : `em ${dataCurta(c.vencimento)}`}.`;
  return `${ola(p.nome)} ${o} Você paga por este link: ${link}\n\nSe já pagou, pode desconsiderar.`;
}
