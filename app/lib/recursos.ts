// O que o cliente pode pedir no projeto. Alimenta o briefing, o orçamento, a tabela de preços e o prompt.
// O `v` é gravado nos pedidos e nos preços: não mudar depois de publicado (o texto pode mudar).
import type { TipoId } from "./site.ts";

type TipoPedido = TipoId | "outro";
export interface Recurso {
  v: string;
  l: string;
  d: string;
  g: string;
  /** Tipos em que faz sentido oferecer. O que já vem no tipo (ex.: pagamento na loja) não é oferecido. */
  em: TipoPedido[];
  /** Depende de análise até alguém decidir o contrário na tela de preços. */
  analise?: boolean;
}

const TODOS: TipoPedido[] = ["landing", "institucional", "loja", "sistema", "portal", "outro"];
const menos = (...t: TipoPedido[]) => TODOS.filter((x) => !t.includes(x));

export const RECURSOS: Recurso[] = [
  { v: "whatsapp", g: "Contato", l: "Botão do WhatsApp", d: "Abre a conversa com você", em: TODOS },
  { v: "formulario", g: "Contato", l: "Formulário de contato", d: "As mensagens chegam no seu e-mail", em: TODOS },
  { v: "mapa", g: "Contato", l: "Mapa e endereço", d: "Para quem vai até você", em: menos("sistema") },
  { v: "novidades", g: "Contato", l: "Lista de e-mails", d: "Guarda contatos para receber novidades", em: TODOS },

  { v: "editar", g: "Conteúdo", l: "Painel para eu editar", d: "Você troca textos e fotos sem depender de ninguém", em: ["landing", "institucional", "outro"] },
  { v: "blog", g: "Conteúdo", l: "Blog", d: "Publicação de artigos e notícias", em: menos("landing", "portal") },
  { v: "busca", g: "Conteúdo", l: "Busca no site", d: "Encontra páginas e artigos", em: ["institucional", "portal", "outro"] },
  { v: "idiomas", g: "Conteúdo", l: "Mais de um idioma", d: "Para clientes de outros países", em: TODOS },

  { v: "agendamento", g: "Vendas e atendimento", l: "Agendamento", d: "A pessoa escolhe o dia e a hora", em: menos("portal") },
  { v: "pagamento", g: "Vendas e atendimento", l: "Pagamento online", d: "Pix e cartão", em: menos("loja") },
  { v: "assinatura", g: "Vendas e atendimento", l: "Cobrança mensal", d: "Plano, clube ou mensalidade dos seus clientes", em: menos("landing") },
  { v: "frete", g: "Vendas e atendimento", l: "Cálculo de frete", d: "Valor e prazo pelo CEP", em: ["loja"] },
  { v: "cupons", g: "Vendas e atendimento", l: "Cupons de desconto", d: "Códigos para promoções", em: ["loja"] },
  { v: "avaliacoes", g: "Vendas e atendimento", l: "Avaliações de produtos", d: "Nota e comentário de quem comprou", em: ["loja"] },

  { v: "mercado", g: "Funções avançadas", l: "Caixa, estoque e contas", d: "Vender no balcão, repor e saber o lucro", em: ["sistema"], analise: true },
  { v: "crm", g: "Funções avançadas", l: "Clientes e propostas", d: "Com quem falar hoje, preço pelo WhatsApp e meta do mês", em: ["sistema"], analise: true },
  { v: "escola", g: "Funções avançadas", l: "Turmas, chamada e mensalidades", d: "Para quem dá aula em turma: lugares, presença e quem pagou", em: ["sistema"], analise: true },
  { v: "restaurante", g: "Funções avançadas", l: "Mesas, comandas e cozinha", d: "Para restaurante: pedido na mesa, tela da cozinha, cardápio e caixa do dia", em: ["sistema"], analise: true },
  { v: "oficina", g: "Funções avançadas", l: "Carros, orçamento e conserto", d: "Para oficina: o cliente aprova pelo celular, o mecânico marca o que fez", em: ["sistema"], analise: true },
  { v: "pousada", g: "Funções avançadas", l: "Quartos, reservas e hóspedes", d: "Para pousada: quem chega, quem sai, a conta de cada um e a limpeza", em: ["sistema"], analise: true },
  { v: "login", g: "Funções avançadas", l: "Área com login", d: "Conteúdo só para quem tem conta", em: menos("landing", "loja") },
  { v: "relatorios", g: "Funções avançadas", l: "Relatórios", d: "Números do negócio em tabelas e gráficos", em: ["loja", "sistema", "outro"] },
  { v: "avisos", g: "Funções avançadas", l: "Avisos automáticos", d: "Um e-mail quando algo importante acontece", em: menos("landing", "portal") },
  { v: "integracao", g: "Funções avançadas", l: "Integração com outro sistema", d: "Estoque, nota fiscal, planilha ou outro programa", em: menos("landing"), analise: true },
  { v: "ia", g: "Funções avançadas", l: "Assistente com IA", d: "Responde às dúvidas de quem visita o site", em: TODOS, analise: true },

  { v: "logo", g: "Ajuda com o material", l: "Criação da logo", d: "Para quem ainda não tem marca", em: TODOS },
  { v: "textos", g: "Ajuda com o material", l: "Escrita dos textos", d: "A gente escreve, você aprova", em: menos("sistema") },
  { v: "cadastro", g: "Ajuda com o material", l: "Cadastro dos produtos", d: "Fotos, preços e descrições já no lugar", em: ["loja"] },
];

export const FAIXAS_PRODUTOS = ["Até 30", "De 31 a 100", "De 101 a 500", "Mais de 500"];
