// As situações de um pedido: nome, de quem é a vez e o que o cliente lê em cada uma.
import type { Arquivo } from "./arquivos.ts";

export interface Situacao {
  l: string;
  /** Título na área do cliente, quando a vez é dele: o que fazer agora. */
  voce?: string;
  /** Quem precisa agir agora. null: ninguém. */
  vez: "cliente" | "agencia" | null;
  txt: string;
  /** Posição na linha do tempo (índice de ETAPAS_PEDIDO). */
  etapa: number;
}

export const ETAPAS_PEDIDO = ["Pedido", "Proposta", "Contratação", "Desenvolvimento", "Aprovação", "Entrega"];

export const SITUACOES = {
  recebido: { l: "Recebido", vez: "agencia", etapa: 0, txt: "Recebemos o seu pedido. Vamos ler as respostas e falar com você por aqui." },
  analise: { l: "Em análise", vez: "agencia", etapa: 1, txt: "Estamos lendo as suas respostas e preparando a proposta." },
  proposta: { l: "Proposta enviada", voce: "Leia a proposta e responda", vez: "cliente", etapa: 1, txt: "A proposta está pronta. Leia com calma, aceite ou peça mudanças." },
  assinatura: { l: "Aguardando assinatura", voce: "Assine o termo de trabalho", vez: "cliente", etapa: 2, txt: "Falta assinar o termo de trabalho para o projeto começar." },
  parcela1: { l: "Aguardando 1ª parcela", voce: "Pague a 1ª parcela", vez: "cliente", etapa: 2, txt: "O desenvolvimento começa assim que a primeira parcela for confirmada." },
  desenvolvimento: { l: "Em desenvolvimento", vez: "agencia", etapa: 3, txt: "O seu projeto está sendo feito. Avisamos quando houver algo para ver." },
  feedback: { l: "Aguardando seu feedback", voce: "Veja o seu site e responda", vez: "cliente", etapa: 4, txt: "Tem uma versão do seu site pronta para você ver. Aprove ou peça mudanças." },
  ajustes: { l: "Em ajustes", vez: "agencia", etapa: 4, txt: "Estamos fazendo as mudanças que você pediu." },
  parcela2: { l: "Aguardando 2ª parcela", voce: "Pague a 2ª parcela", vez: "cliente", etapa: 5, txt: "Você aprovou a prévia. Falta a segunda parcela para concluir a entrega." },
  entrega: { l: "Preparando a entrega", vez: "agencia", etapa: 5, txt: "Está tudo certo do seu lado. Estamos finalizando a publicação ou a entrega dos arquivos." },
  concluido: { l: "Concluído", vez: null, etapa: 6, txt: "O projeto foi entregue. Se precisar de algo, fale com a gente em Ajuda." },
  pausado: { l: "Pausado", vez: null, etapa: -1, txt: "O projeto está parado por enquanto. O motivo está no histórico ou nos recados." },
  cancelado: { l: "Cancelado", vez: null, etapa: -1, txt: "Este pedido foi encerrado. Se quiser retomar, escreva nos recados." },
} as const satisfies Record<string, Situacao>;

export type SituacaoId = keyof typeof SITUACOES;
export const ehSituacao = (s: string): s is SituacaoId => Object.hasOwn(SITUACOES, s);
export const situacao = (s: string): Situacao => (ehSituacao(s) ? SITUACOES[s] : { l: s, vez: null, txt: "", etapa: -1 });

/** Como o cliente lê a situação. `conferindo`: ele avisou que pagou tudo o que está aberto. `semTermo`: a agência ainda não liberou o termo. */
export function situacaoDoCliente(s: string, { conferindo = false, semTermo = false } = {}): Pick<Situacao, "l" | "vez" | "txt"> {
  const { l, voce, vez, txt } = situacao(s);
  if (conferindo && (s === "parcela1" || s === "parcela2")) return { l: "Conferindo o pagamento", vez: "agencia", txt: "Você avisou que pagou. Assim que a gente confirmar, o projeto segue. Não precisa fazer nada agora." };
  if (semTermo && s === "assinatura") return { l: "Preparando o termo", vez: "agencia", txt: "Você aceitou a proposta. Estamos preparando o termo de trabalho e avisamos quando estiver pronto." };
  return { l: voce ?? l, vez, txt };
}
/** O cliente já avisou o pagamento de todas as cobranças abertas. */
export const conferindoTudo = (abertas: { informadoEm: string | null }[]) => abertas.length > 0 && abertas.every((c) => c.informadoEm);

/** Nome da situação no painel da agência, onde "seu feedback" confundiria. */
export const nomeNoPainel = (s: string) => (s === "feedback" ? "Aguardando o cliente avaliar" : situacao(s).l);

export const CHAMADO = { aberto: "Aguardando resposta", respondido: "Respondido", resolvido: "Resolvido" } as const;
export type ChamadoStatus = keyof typeof CHAMADO;

/** Tamanho máximo de um recado ou mensagem de chamado. */
export const TEXTO_MAX = 4000;
export type Autor = "cliente" | "agencia";
export interface Mensagem {
  id: number;
  autor: Autor;
  /** Funcionário que escreveu. Vazio: cliente ou conta principal. */
  por: string;
  texto: string;
  arquivos: Arquivo[];
  criadoEm: string;
}
/** Anotação de um chamado que só a equipe lê. */
export interface Nota {
  id: number;
  por: string;
  texto: string;
  criadoEm: string;
}
export interface Evento {
  id: number;
  status: string;
  autor: Autor;
  texto: string;
  criadoEm: string;
}

/** Endereço de protótipo: só https, para não virar um link perigoso na tela do cliente. */
export function urlPrototipo(s: string): string | null {
  try {
    const u = new URL(s.trim());
    return u.protocol === "https:" && u.href.length <= 500 ? u.href : null;
  } catch {
    return null;
  }
}

/** Para onde voltar depois de entrar: só caminhos da própria área do cliente. */
export const voltaSegura = (s: string | null) => (s && /^\/cliente(\/[\w/-]*)?$/.test(s) ? s : "/cliente");

export const SENHA_MIN = 8;
export function erroConta(c: { nome?: string; email?: string; senha?: string }): string | null {
  if (c.nome !== undefined && !c.nome) return "Escreva o seu nome.";
  if (c.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email)) return "Confira o e-mail. Exemplo: nome@empresa.com.br";
  if (c.senha !== undefined && (c.senha.length < SENHA_MIN || c.senha.length > 200)) return `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`;
  return null;
}
