// Lista de conferência da entrega. O pedido só vai para "Concluído" com todos os itens marcados.
// Os códigos ficam gravados nos pedidos: não mudar.

/** Código do item: quem marcou e quando. */
export type Conferencia = Record<string, { por: string; em: string }>;

interface Item {
  id: string;
  l: string;
  /** Só em um dos formatos. */
  so?: "entrega" | "gestao";
}
const ITENS: Item[] = [
  { id: "celular", l: "Todas as páginas abertas no celular e no computador" },
  { id: "formularios", l: "Formulários, botões e pagamentos testados até o fim" },
  { id: "textos", l: "Textos, preços e contatos conferidos, sem conteúdo de exemplo" },
  { id: "dominio", l: "Domínio do cliente funcionando, com o cadeado de segurança" },
  { id: "google", l: "Título, descrição e imagem de compartilhamento de cada página" },
  { id: "privacidade", l: "Política de privacidade no ar, se o site recebe dados" },
  { id: "senhas", l: "Senhas de teste trocadas e acessos do cliente funcionando" },
  { id: "copia", l: "Cópia de segurança automática ligada, com uma restauração testada", so: "gestao" },
  { id: "painel", l: "Site ligado ao painel, com o teste de tirar e colocar no ar", so: "gestao" },
  { id: "arquivos", l: "Arquivos, banco e instruções entregues ao cliente", so: "entrega" },
];
export const itensDa = (cuidado: boolean) => ITENS.filter((i) => !i.so || (i.so === "gestao") === cuidado);
export const faltamNa = (c: Conferencia, cuidado: boolean) => itensDa(cuidado).filter((i) => !c[i.id]);

/** Guarda quem marcou cada item. O que já estava marcado continua com o nome de quem marcou primeiro. */
export function marcar(antes: Conferencia, ids: string[], por: string, em = new Date().toISOString()): Conferencia {
  return Object.fromEntries(ITENS.filter((i) => ids.includes(i.id)).map((i) => [i.id, antes[i.id] ?? { por: por || "Conta principal", em }]));
}
