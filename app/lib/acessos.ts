// O que cada pessoa da agência pode fazer. Uma função é um pacote de acessos; o total é a soma das funções com os acessos avulsos.
// Os códigos ficam gravados no banco: não mudar.

export const ACESSOS = {
  pedidos: { l: "Ver pedidos", d: "Briefing, situação, recados (só leitura), histórico e anotações" },
  situacao: { l: "Mudar a situação do pedido", d: "Sem o acesso Pagamentos, não passa por cima de um pagamento que falta" },
  desenvolver: { l: "Projeto e prévia", d: "Baixar os arquivos do projeto e enviar a prévia ao cliente" },
  recados: { l: "Responder recados", d: "Conversar com o cliente dentro do pedido e ver o contato dele" },
  chamados: { l: "Ajuda", d: "Ler e responder os pedidos de ajuda" },
  clientes: { l: "Contas dos clientes", d: "Gerar link de acesso e de senha nova" },
  propostas: { l: "Propostas", d: "Preparar e enviar propostas, ver valores e o termo" },
  financeiro: { l: "Pagamentos", d: "Cobranças, recebimentos e mensalidades" },
  sites: { l: "Sites", d: "Ligar sites ao painel, tirar do ar e colocar de volta" },
  assistente: { l: "Assistente", d: "Ligar a inteligência artificial e escrever as respostas" },
  precos: { l: "Preços", d: "Tabela do orçamento" },
  ajustes: { l: "Ajustes", d: "Dados da agência, termo de trabalho e a chave Pix que recebe os pagamentos" },
  redes: { l: "Redes", d: "Gerar os posts do Instagram da agência" },
  apagar: { l: "Apagar registros", d: "Apagar pedidos, contas de clientes e conversas, nas telas que a pessoa já vê" },
} as const;
export type Acesso = keyof typeof ACESSOS;
export const TODOS = Object.keys(ACESSOS) as Acesso[];

export const FUNCOES = {
  dev: { l: "Desenvolvimento", d: "Pedidos, projeto, prévia e sites. Não vê valores nem o contato do cliente", tem: ["pedidos", "situacao", "desenvolver", "sites"] },
  financeiro: { l: "Financeiro", d: "Propostas, cobranças e mensalidades", tem: ["pedidos", "propostas", "financeiro"] },
  atendimento: { l: "Atendimento", d: "Recados, pedidos de ajuda e contas dos clientes", tem: ["pedidos", "recados", "chamados", "clientes"] },
  marketing: { l: "Marketing", d: "Só os posts do Instagram. Não vê pedidos, clientes nem valores", tem: ["redes"] },
  admin: { l: "Administração", d: "Acesso a tudo, inclusive à equipe", tem: TODOS },
} as const satisfies Record<string, { l: string; d: string; tem: readonly Acesso[] }>;
export type Funcao = keyof typeof FUNCOES;
export const FUNCAO_IDS = Object.keys(FUNCOES) as Funcao[];

/** Lê uma lista do formulário ou do banco e descarta o que não existe. */
export const lerLista = <T extends string>(validos: readonly T[], l: readonly string[]): T[] => validos.filter((v) => l.includes(v));

export const acessosDe = (funcoes: readonly Funcao[], extras: readonly Acesso[]): Acesso[] =>
  TODOS.filter((a) => extras.includes(a) || funcoes.some((f) => (FUNCOES[f].tem as readonly Acesso[]).includes(a)));

export const GRUPOS = ["Dia a dia", "Clientes e sites", "Configurações"] as const;
export type Grupo = (typeof GRUPOS)[number];
/** Menu do painel, na ordem. A primeira página permitida é a inicial de cada pessoa. */
export const MENU: { to: string; l: string; acesso: Acesso; grupo: Grupo }[] = [
  { to: "/admin", l: "Início", acesso: "pedidos", grupo: "Dia a dia" },
  { to: "/admin/pedidos", l: "Pedidos", acesso: "pedidos", grupo: "Dia a dia" },
  { to: "/admin/chamados", l: "Ajuda", acesso: "chamados", grupo: "Dia a dia" },
  { to: "/admin/financeiro", l: "Pagamentos", acesso: "financeiro", grupo: "Dia a dia" },
  { to: "/admin/clientes", l: "Clientes", acesso: "clientes", grupo: "Clientes e sites" },
  { to: "/admin/sites", l: "Sites", acesso: "sites", grupo: "Clientes e sites" },
  { to: "/admin/redes", l: "Redes", acesso: "redes", grupo: "Clientes e sites" },
  { to: "/admin/precos", l: "Preços", acesso: "precos", grupo: "Configurações" },
  { to: "/admin/assistente", l: "Assistente", acesso: "assistente", grupo: "Configurações" },
  { to: "/admin/ajustes", l: "Ajustes", acesso: "ajustes", grupo: "Configurações" },
];
export const inicioDe = (acessos: readonly Acesso[]) => MENU.find((m) => acessos.includes(m.acesso))?.to ?? "/admin/conta";

/** Quem resolve cada situação em que a vez é da agência. */
const RESOLVE: Record<string, Acesso> = { recebido: "propostas", analise: "propostas", desenvolvimento: "desenvolver", ajustes: "desenvolver", entrega: "desenvolver" };
export const ehComigo = (status: string, acessos: readonly Acesso[]) => Boolean(RESOLVE[status]) && acessos.includes(RESOLVE[status]);
