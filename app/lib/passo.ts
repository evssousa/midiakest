// O que a agência faz agora em cada pedido: um título, uma frase e o botão que resolve. Sem rede e sem banco.
import { TODOS, type Acesso } from "./acessos.ts";
import { situacao } from "./pedidos.ts";

export interface Contexto {
  /** Endereço do pedido no painel. */
  aqui: string;
  acessos: readonly Acesso[];
  /** Situação da última proposta. */
  proposta: string | null;
  vencida: boolean;
  /** O termo já pode ser assinado pelos clientes. */
  liberado: boolean;
  /** O cliente avisou que pagou e ninguém conferiu. */
  conferir: boolean;
  comentarios: number;
  /** Itens que faltam na conferência da entrega. */
  faltam: number;
  /** Site cuidado que ainda não está ligado ao painel. */
  semSite: boolean;
}
export interface Passo {
  titulo: string;
  texto: string;
  botoes: { l: string; to: string }[];
  /** A vez é do cliente: aparece o lembrete pelo WhatsApp. */
  lembrar?: boolean;
  /** Tudo conferido: aparece o botão que conclui o pedido. */
  concluir?: boolean;
}
const VAZIO: Contexto = { aqui: "", acessos: TODOS, proposta: null, vencida: false, liberado: true, conferir: false, comentarios: 0, faltam: 1, semSite: false };

export function agora(status: string, contexto: Partial<Contexto> = {}): Passo {
  const c = { ...VAZIO, ...contexto };
  const pode = (a: Acesso) => c.acessos.includes(a);
  const contratacao = `${c.aqui}/contratacao`;
  const ver = { l: "Ver a proposta", to: `${contratacao}?parte=proposta` };
  const propostas = pode("propostas") || pode("financeiro");
  switch (status) {
    case "recebido":
    case "analise":
      if (!pode("propostas")) return { titulo: "A proposta está sendo preparada", texto: "Quem cuida das propostas responde este pedido. Você não precisa fazer nada agora.", botoes: [] };
      if (c.proposta === "recusada") return { titulo: "Envie outra proposta", texto: "O cliente pediu mudanças. O que ele escreveu está no histórico.", botoes: [{ l: "Preparar outra proposta", to: `${contratacao}?parte=proposta` }, { l: "Ler o que ele pediu", to: `${c.aqui}/historico` }] };
      return { titulo: "Prepare a proposta", texto: "Leia o que o cliente respondeu e envie o que será feito, o valor e o prazo.", botoes: [{ l: "Preparar proposta", to: `${contratacao}?parte=proposta` }, { l: "Ler as respostas do cliente", to: `${c.aqui}/respostas` }] };
    case "proposta":
      if (c.vencida && pode("propostas")) return { titulo: "A proposta venceu", texto: "O cliente não respondeu até a data combinada. Envie outra para ele poder aceitar.", botoes: [{ l: "Enviar outra proposta", to: `${contratacao}?parte=proposta` }] };
      return { titulo: "Esperando o cliente responder à proposta", texto: "Quando ele aceitar ou pedir mudanças, o pedido volta para você.", botoes: propostas ? [ver] : [], lembrar: true };
    case "assinatura":
      if (!c.liberado) return { titulo: "Libere o termo de trabalho", texto: pode("ajustes") ? "O cliente aceitou a proposta, mas a assinatura está desligada. Libere o termo para ele assinar." : "O cliente aceitou a proposta, mas a assinatura está desligada. Peça a um administrador para liberar o termo em Ajustes.", botoes: pode("ajustes") ? [{ l: "Liberar o termo", to: "/admin/ajustes?parte=termo" }] : [] };
      return { titulo: "Esperando o cliente assinar o termo", texto: "Ele aceitou a proposta. O projeto começa depois da assinatura e do primeiro pagamento.", botoes: propostas ? [{ l: "Ver o termo", to: `${contratacao}?parte=termo` }] : [], lembrar: true };
    case "parcela1":
    case "parcela2": {
      const qual = status === "parcela1" ? "primeira" : "segunda";
      if (c.conferir && !pode("financeiro")) return { titulo: "O pagamento está em conferência", texto: "Quem cuida dos pagamentos confirma se o dinheiro entrou.", botoes: [] };
      if (c.conferir) return { titulo: "Confira o pagamento", texto: "O cliente avisou que pagou. Veja se o dinheiro entrou na conta e confirme.", botoes: [{ l: "Conferir pagamento", to: `${contratacao}?parte=cobrancas` }] };
      return { titulo: `Esperando o pagamento da ${qual} parcela`, texto: status === "parcela1" ? "O projeto começa quando o pagamento for confirmado." : "O cliente aprovou a prévia. A entrega vem depois deste pagamento.", botoes: pode("financeiro") ? [{ l: "Ver a cobrança", to: `${contratacao}?parte=cobrancas` }] : [], lembrar: true };
    }
    case "desenvolvimento":
      if (!pode("desenvolver")) return { titulo: "O site está sendo feito", texto: "Quem desenvolve envia a prévia quando ela ficar pronta.", botoes: [] };
      return { titulo: "Faça o site e envie a prévia", texto: "Com o site no ar em um endereço provisório, envie para o cliente ver e comentar.", botoes: [{ l: "Enviar a prévia", to: `${c.aqui}/previa` }, { l: "Abrir os arquivos do projeto", to: `${c.aqui}/projeto` }] };
    case "feedback":
      return { titulo: "Esperando o cliente ver a prévia", texto: "Ele aprova ou pede mudanças. A resposta aparece aqui.", botoes: pode("desenvolver") ? [{ l: "Ver a prévia enviada", to: `${c.aqui}/previa` }] : [], lembrar: true };
    case "ajustes":
      if (!pode("desenvolver")) return { titulo: "O site está em ajustes", texto: "Quem desenvolve está fazendo as mudanças que o cliente pediu.", botoes: [] };
      return {
        titulo: "Faça as mudanças que o cliente pediu", texto: c.comentarios ? `Falta resolver ${c.comentarios === 1 ? "1 comentário" : `${c.comentarios} comentários`} em cima da prévia. Depois, envie a nova versão.` : "O que ele escreveu está no histórico. Depois de mudar, envie a nova versão.",
        botoes: [c.comentarios ? { l: "Ver os comentários", to: `${c.aqui}/revisar` } : { l: "Ler o que ele pediu", to: `${c.aqui}/historico` }, { l: "Enviar a nova versão", to: `${c.aqui}/previa` }],
      };
    case "entrega":
      if (!pode("desenvolver")) return { titulo: "A entrega está sendo preparada", texto: "Quem desenvolve confere tudo antes de entregar.", botoes: [] };
      if (c.faltam) return { titulo: "Confira a entrega", texto: `Está tudo pago. ${c.faltam === 1 ? "Falta 1 item" : `Faltam ${c.faltam} itens`} da lista antes de concluir.`, botoes: [{ l: "Conferir a entrega", to: `${c.aqui}/conferencia` }, ...(c.semSite && pode("sites") ? [{ l: "Ligar o site ao painel", to: `/admin/sites?parte=ligar&pedido=${c.aqui.split("/").pop()}` }] : [])] };
      return { titulo: "Tudo conferido", texto: "Conclua o pedido para o cliente receber o aviso de que está pronto.", botoes: [], concluir: pode("situacao") };
    case "concluido":
      return { titulo: "Projeto entregue", texto: "Não há nada para fazer neste pedido.", botoes: [], lembrar: true };
    default:
      return { titulo: `Pedido ${situacao(status).l.toLowerCase()}`, texto: "Para continuar com ele, mude a situação.", botoes: pode("situacao") ? [{ l: "Mudar a situação", to: `${c.aqui}/situacao` }] : [] };
  }
}
