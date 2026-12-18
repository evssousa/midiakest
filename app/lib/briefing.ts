// Perguntas do briefing. Esta lista alimenta o formulário, a validação no servidor, o painel, o e-mail e o WhatsApp.
import { FAIXAS_PRODUTOS, RECURSOS } from "./recursos.ts";
import { TIPO_LABEL } from "./site.ts";

export type Respostas = Record<string, string | string[]>;

interface Base {
  id: string;
  label: string;
  ajuda?: string;
  obrigatorio?: boolean;
  /** Só aparece (e só é guardada) quando a condição vale. */
  quando?: (r: Respostas) => boolean;
}
interface Opcao {
  v: string;
  l: string;
  d?: string;
  /** Grupo, para listas longas. */
  g?: string;
  /** Tipos de projeto em que a opção existe. Sem isso, existe em todos. */
  em?: string[];
}
export type Campo =
  | (Base & { tipo: "texto"; placeholder?: string; max: number; auto?: string })
  | (Base & { tipo: "email"; placeholder?: string; max: number; auto?: string })
  | (Base & { tipo: "tel"; placeholder?: string; max: number; auto?: string })
  | (Base & { tipo: "area"; placeholder?: string; max: number })
  | (Base & { tipo: "escolha"; opcoes: Opcao[] })
  | (Base & { tipo: "multi"; opcoes: Opcao[] });

export interface Etapa {
  id: string;
  titulo: string;
  curto: string;
  intro: string;
  campos: Campo[];
}

const eh = (...t: string[]) => (r: Respostas) => t.includes(String(r.tipo));
const naoSuporte = (r: Respostas) => r.tipo !== "suporte";
const op = (...l: string[]) => l.map((x) => ({ v: x, l: x }));

export const ETAPAS: Etapa[] = [
  {
    id: "projeto",
    titulo: "O que você precisa?",
    curto: "Projeto",
    intro: "Se estiver em dúvida, escolha o mais próximo. A gente ajusta na conversa.",
    campos: [
      {
        id: "tipo", tipo: "escolha", label: "Tipo de projeto", obrigatorio: true,
        opcoes: [
          { v: "landing", l: TIPO_LABEL.landing, d: "Uma página para campanha ou anúncio" },
          { v: "institucional", l: TIPO_LABEL.institucional, d: "A empresa apresentada na internet" },
          { v: "loja", l: TIPO_LABEL.loja, d: "Venda de produtos com pagamento" },
          { v: "sistema", l: TIPO_LABEL.sistema, d: "Ferramenta para a sua rotina" },
          { v: "portal", l: TIPO_LABEL.portal, d: "Publicação de notícias e artigos" },
          { v: "suporte", l: TIPO_LABEL.suporte, d: "Cuidar de um site que já existe" },
          { v: "outro", l: "Ainda não sei", d: "Quero ajuda para decidir" },
        ],
      },
      { id: "objetivo", tipo: "area", label: "O que esse projeto precisa resolver?", obrigatorio: true, max: 2000, placeholder: "Ex.: receber pedidos de orçamento sem depender só do Instagram" },
      { id: "site_atual", tipo: "texto", label: "Já tem um site? Qual o endereço?", max: 300, placeholder: "www.suaempresa.com.br", ajuda: "Deixe em branco se não tiver." },
    ],
  },
  {
    id: "negocio",
    titulo: "Conte sobre o seu negócio",
    curto: "Negócio",
    intro: "Escreva do seu jeito, como explicaria para um cliente novo.",
    campos: [
      { id: "empresa", tipo: "texto", label: "Nome da empresa ou do projeto", obrigatorio: true, max: 160, auto: "organization" },
      { id: "ramo", tipo: "texto", label: "O que você vende ou faz?", obrigatorio: true, max: 300, placeholder: "Ex.: clínica odontológica, roupas infantis, consultoria" },
      { id: "cidade", tipo: "texto", label: "Cidade ou região que atende", max: 160, placeholder: "Ex.: Fortaleza e região metropolitana" },
      { id: "publico", tipo: "area", label: "Quem são os seus clientes?", max: 1000, placeholder: "Ex.: famílias do bairro, empresas pequenas, noivas" },
      { id: "diferencial", tipo: "area", label: "Por que escolhem você?", max: 1500, placeholder: "Ex.: atendimento no mesmo dia, fabricação própria" },
      { id: "redes", tipo: "texto", label: "Instagram ou outras redes", max: 300, placeholder: "@suaempresa" },
    ],
  },
  {
    id: "conteudo",
    titulo: "O que o projeto precisa ter?",
    curto: "Conteúdo",
    intro: "Marque o que fizer sentido. Nada aqui é definitivo.",
    campos: [
      { id: "paginas", tipo: "multi", label: "Páginas", quando: eh("institucional", "loja", "portal", "outro"), opcoes: op("Início", "Sobre", "Serviços", "Produtos", "Portfólio ou galeria", "Perguntas frequentes", "Contato") },
      { id: "acao", tipo: "escolha", label: "O que a pessoa deve fazer na página?", quando: eh("landing"), opcoes: op("Chamar no WhatsApp", "Preencher um formulário", "Comprar", "Agendar um horário", "Inscrever-se") },
      { id: "produtos", tipo: "escolha", label: "Quantos produtos terá a loja?", quando: eh("loja"), opcoes: op(...FAIXAS_PRODUTOS) },
      { id: "rotina", tipo: "area", label: "Como você faz esse trabalho hoje?", quando: eh("sistema"), obrigatorio: true, max: 3000, placeholder: "Ex.: anoto os agendamentos no caderno e confirmo um por um no WhatsApp" },
      { id: "usuarios", tipo: "texto", label: "Quem vai usar o sistema?", quando: eh("sistema"), max: 300, placeholder: "Ex.: eu, 3 atendentes e os clientes" },
      { id: "problema", tipo: "area", label: "O que precisa de cuidado no site atual?", quando: eh("suporte"), obrigatorio: true, max: 2000, placeholder: "Ex.: está lento e quem fez não atende mais" },
      { id: "recursos", tipo: "multi", label: "Recursos", quando: naoSuporte, opcoes: RECURSOS },
      { id: "marca", tipo: "escolha", label: "Como está a sua marca?", quando: naoSuporte, opcoes: op("Tenho logo e cores definidas", "Tenho só o logo", "Ainda não tenho") },
      { id: "material", tipo: "escolha", label: "E os textos e as fotos?", quando: naoSuporte, opcoes: op("Estão prontos", "Tenho uma parte", "Preciso de ajuda") },
      { id: "referencias", tipo: "area", label: "Sites de que você gosta", quando: naoSuporte, max: 1500, placeholder: "Cole até 3 endereços e diga o que gostou em cada um" },
      { id: "arquivos", tipo: "texto", label: "Link com logo, fotos ou documentos", max: 500, placeholder: "Google Drive, Dropbox ou WeTransfer", ajuda: "Confira se o link está liberado para quem o receber. Não envie senhas." },
    ],
  },
  {
    id: "contratacao",
    titulo: "Como você prefere contratar?",
    curto: "Contratação",
    intro: "São dois formatos. Se não souber, a gente explica na conversa.",
    campos: [
      {
        id: "plano", tipo: "escolha", label: "Formato", obrigatorio: true,
        opcoes: [
          { v: "entrega", l: "Site entregue", d: "Valor único. O site vai para a sua hospedagem." },
          { v: "gestao", l: "Site cuidado", d: "Entrada e mensalidade. Fica no nosso servidor, com suporte." },
          { v: "nao-sei", l: "Quero ajuda para escolher", d: "Expliquem o que combina com o meu caso." },
        ],
      },
      { id: "dominio", tipo: "escolha", label: "Domínio (o endereço www)", opcoes: op("Já tenho", "Ainda não tenho", "Não sei") },
      { id: "hospedagem", tipo: "escolha", label: "Hospedagem", opcoes: op("Já tenho", "Ainda não tenho", "Não sei") },
      { id: "prazo", tipo: "escolha", label: "Para quando você precisa?", opcoes: op("O quanto antes", "Em até 1 mês", "Em 2 ou 3 meses", "Sem pressa") },
      { id: "investimento", tipo: "texto", label: "Quanto pretende investir?", max: 120, ajuda: "Ajuda a propor algo que caiba no seu orçamento." },
    ],
  },
  {
    id: "contato",
    titulo: "Para onde mandamos a proposta?",
    curto: "Contato",
    intro: "Usamos esses dados só para responder ao seu pedido.",
    campos: [
      { id: "nome", tipo: "texto", label: "Seu nome", obrigatorio: true, max: 120, auto: "name" },
      { id: "whatsapp", tipo: "tel", label: "WhatsApp com DDD", obrigatorio: true, max: 40, placeholder: "(85) 90000-0000", auto: "tel" },
      { id: "email", tipo: "email", label: "E-mail", obrigatorio: true, max: 190, auto: "email" },
      { id: "horario", tipo: "escolha", label: "Melhor horário para conversar", opcoes: op("Manhã", "Tarde", "Noite", "Qualquer horário") },
      { id: "observacoes", tipo: "area", label: "Quer contar mais alguma coisa?", max: 3000 },
    ],
  },
];

export const CAMPOS = ETAPAS.flatMap((e) => e.campos);
export const visivel = (c: Campo, r: Respostas) => !c.quando || c.quando(r);
export const opcoesDe = (c: Campo & { opcoes: Opcao[] }, r: Respostas) => c.opcoes.filter((o) => !o.em || o.em.includes(String(r.tipo)));

export function erroDoCampo(c: Campo, r: Respostas): string | null {
  if (!visivel(c, r)) return null;
  const v = r[c.id];
  const vazio = Array.isArray(v) ? v.length === 0 : !v?.trim();
  if (vazio) {
    if (!c.obrigatorio) return null;
    return c.tipo === "escolha" ? "Escolha uma opção para continuar." : "Preencha este campo para continuar.";
  }
  if (c.tipo === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim())) return "Confira o e-mail. Exemplo: nome@empresa.com.br";
  if (c.tipo === "tel") {
    const n = String(v).replace(/\D/g, "").length;
    if (n < 10 || n > 15) return "Inclua o DDD e o número completo.";
  }
  return null;
}

export function errosDe(campos: Campo[], r: Respostas): Record<string, string> {
  const erros: Record<string, string> = {};
  for (const c of campos) {
    const e = erroDoCampo(c, r);
    if (e) erros[c.id] = e;
  }
  return erros;
}

/** Aceita só campos conhecidos, visíveis e com opções válidas; corta o que passar do tamanho. */
export function limpar(bruto: unknown): Respostas {
  const b = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  const r: Respostas = {};
  for (const c of CAMPOS) {
    const v = b[c.id];
    if (c.tipo === "multi") {
      // O tipo é o primeiro campo: aqui ele já foi lido.
      const ok = new Set(opcoesDe(c, r).map((o) => o.v));
      if (Array.isArray(v)) r[c.id] = [...new Set(v.filter((x): x is string => typeof x === "string" && ok.has(x)))];
    } else if (typeof v === "string") {
      if (c.tipo === "escolha") {
        if (c.opcoes.some((o) => o.v === v)) r[c.id] = v;
      } else r[c.id] = v.trim().slice(0, c.max);
    }
  }
  // As condições dependem do tipo, que já foi lido acima.
  for (const c of CAMPOS) if (!visivel(c, r)) delete r[c.id];
  return r;
}

export function valorLegivel(c: Campo, r: Respostas): string {
  const v = r[c.id];
  if (v == null || v.length === 0) return "";
  if (c.tipo === "escolha") return c.opcoes.find((o) => o.v === v)?.l ?? String(v);
  if (!Array.isArray(v)) return v;
  // Briefings antigos guardam o próprio texto no lugar do código.
  return v.map((x) => (c.tipo === "multi" && c.opcoes.find((o) => o.v === x)?.l) || x).join(", ");
}

/** Respostas preenchidas, agrupadas por etapa. */
export const resumo = (r: Respostas) =>
  ETAPAS.map((e) => ({
    id: e.id,
    titulo: e.curto,
    itens: e.campos
      .filter((c) => visivel(c, r))
      .map((c) => ({ id: c.id, label: c.label, valor: valorLegivel(c, r) }))
      .filter((i) => i.valor),
  })).filter((g) => g.itens.length);

const campo = (id: string) => CAMPOS.find((c) => c.id === id)!;

/** Mensagem curta para o WhatsApp (o link tem limite de tamanho). */
export function mensagemWhatsapp(r: Respostas, protocolo?: string) {
  const corta = (s: unknown, n: number) => (String(s).length > n ? `${String(s).slice(0, n)}...` : String(s));
  const linhas = [
    protocolo ? `Olá! Enviei o briefing ${protocolo} pelo site.` : "Olá! Quero pedir uma proposta.",
    "",
    `Projeto: ${valorLegivel(campo("tipo"), r) || "a definir"}`,
    r.empresa ? `Empresa: ${r.empresa}` : null,
    r.ramo ? `Ramo: ${corta(r.ramo, 120)}` : null,
    r.objetivo ? `Objetivo: ${corta(r.objetivo, 300)}` : null,
    r.plano ? `Formato: ${valorLegivel(campo("plano"), r)}` : null,
    r.nome ? `Nome: ${r.nome}` : null,
  ];
  return linhas.filter((x) => x !== null).join("\n");
}

export const STATUS = { novo: "Novo", conversa: "Em conversa", proposta: "Proposta enviada", fechado: "Fechado", perdido: "Não fechou" } as const;
export type StatusId = keyof typeof STATUS;
