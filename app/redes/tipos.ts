// Posts do Instagram da agência (/admin/redes): tipos, formatos, campos e os textos de partida, sem IA.
// Vale no navegador e no servidor. Plano: docs/plano-instagram.md.
import { MUSICA_IDS, type Musica } from "./musica.ts";
import { PLANOS, PROJETOS, SERVICOS, SITE } from "../lib/site.ts";

export const TIPOS = {
  trabalho: { l: "Trabalho", d: "Um site do portfólio" },
  chamada: { l: "Chamada", d: "Um serviço ou forma de contratar" },
  dica: { l: "Dica", d: "Uma ideia por slide" },
  meme: { l: "Meme", d: "Situação, imagem e virada" },
  depoimento: { l: "Depoimento", d: "De um cliente que autorizou" },
} as const;
export type Tipo = keyof typeof TIPOS;
export const TIPO_IDS = Object.keys(TIPOS) as Tipo[];

export const FORMATOS = {
  feed: { l: "Feed", d: "1080 × 1350", w: 1080, h: 1350 },
  carrossel: { l: "Carrossel", d: "Vários slides 1080 × 1350", w: 1080, h: 1350 },
  story: { l: "Story", d: "1080 × 1920", w: 1080, h: 1920 },
  video: { l: "Vídeo", d: "Reels ou story", w: 1080, h: 1920 },
} as const;
export type Formato = keyof typeof FORMATOS;
export const FORMATOS_DO: Record<Tipo, Formato[]> = {
  trabalho: ["feed", "carrossel", "story", "video"],
  chamada: ["feed", "story", "video"],
  dica: ["carrossel", "feed", "story", "video"],
  meme: ["feed", "story", "video"],
  depoimento: ["feed", "story", "video"],
};

/** Limites dos campos: o que cabe na arte sem cortar. */
export const LIMITE = { selo: 28, titulo: 70, texto: 160, item: 90, itens: 5, legenda: 2000, ideia: 300 } as const;

/** O depoimento é a fala do cliente: cabe mais texto que nos outros. */
export const limiteTexto = (tipo: Tipo) => (tipo === "depoimento" ? 320 : LIMITE.texto);
/** Corta na palavra, com reticências, para não mutilar a fala. */
const encurta = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);

export interface Campos {
  tipo: Tipo;
  formato: Formato;
  /** Projeto (id do portfólio), serviço (slug), forma de contratar (`plano:<id>`) ou depoimento (id do pedido). */
  ref: string;
  selo: string;
  titulo: string;
  texto: string;
  /** Destaques do trabalho, passos da dica. No meme não é usado. */
  itens: string[];
  legenda: string;
  /** Todo post tem imagem: projeto do portfólio (id), "marca" (arte com a logo) ou "envio" (foto da pessoa). */
  imagem: string;
  /** Só no vídeo. Vazio: sem música (dá para pôr uma no Instagram). */
  musica: Musica;
}

/** Opções do campo Imagem, na ordem da tela. */
export const IMAGENS: { v: string; l: string }[] = [...PROJETOS.map((p) => ({ v: p.id, l: `Site: ${p.nome}` })), { v: "marca", l: "Arte da marca (logo)" }, { v: "envio", l: "Enviar uma imagem minha" }];

export interface DepoimentoPost {
  id: number;
  nome: string;
  negocio: string;
  texto: string;
}

const HASHTAGS = "#criacaodesites #sites #desenvolvimentoweb #midiakest";
const FECHO = `Conte o que você precisa no briefing: ${SITE.url.replace(/^https?:\/\//, "")}/briefing (link na bio).`;

/** Opções de "sobre o quê" de cada tipo. Dica e meme não têm. */
export function referencias(tipo: Tipo, depoimentos: DepoimentoPost[]): { v: string; l: string }[] {
  if (tipo === "trabalho") return PROJETOS.map((p) => ({ v: p.id, l: p.nome }));
  if (tipo === "chamada") return [...SERVICOS.map((s) => ({ v: s.slug, l: s.titulo })), ...PLANOS.map((p) => ({ v: `plano:${p.id}`, l: p.nome }))];
  if (tipo === "depoimento") return depoimentos.map((d) => ({ v: String(d.id), l: d.negocio ? `${d.nome}, ${d.negocio}` : d.nome }));
  return [];
}

/** Campos de partida de um tipo, antes da IA ou da pessoa mexer. */
export function padrao(tipo: Tipo, ref: string, depoimentos: DepoimentoPost[]): Campos {
  const formato = FORMATOS_DO[tipo][0];
  const r = ref || referencias(tipo, depoimentos)[0]?.v || "";
  // Depoimento fica com a arte da marca: a tela de outro projeto pareceria ser a do cliente que falou.
  const servico = SERVICOS.find((s) => s.slug === r);
  const imagem = tipo === "trabalho" ? r : tipo === "chamada" ? (PROJETOS.find((p) => p.tipo === servico?.tipo)?.id ?? PROJETOS[0].id) : tipo === "depoimento" ? "marca" : tipo === "dica" ? "vibecoin" : "animeprofile";
  const base = { tipo, formato, ref: r, itens: [] as string[], imagem, musica: "" as Musica };
  if (tipo === "trabalho") {
    const p = PROJETOS.find((x) => x.id === r) ?? PROJETOS[0];
    return { ...base, ref: p.id, imagem: p.id, selo: "Trabalho novo", titulo: p.nome, texto: p.texto, legenda: `${p.nome}: ${p.texto}\n\nQuer um site assim? ${FECHO}\n\n${HASHTAGS}` };
  }
  if (tipo === "chamada") {
    const plano = r.startsWith("plano:") ? PLANOS.find((p) => `plano:${p.id}` === r) : undefined;
    if (plano) return { ...base, selo: plano.pagamento, titulo: plano.nome, texto: plano.resumo, legenda: `${plano.nome}: ${plano.resumo}\n\n${FECHO}\n\n${HASHTAGS}` };
    const s = SERVICOS.find((x) => x.slug === r) ?? SERVICOS[0];
    return { ...base, ref: s.slug, selo: "Mídia Kest", titulo: s.titulo, texto: s.resumo, legenda: `${s.titulo}\n\n${s.intro}\n\n${FECHO}\n\n${HASHTAGS}` };
  }
  if (tipo === "dica") {
    return {
      ...base,
      selo: "Dica",
      titulo: "3 sinais de que o seu site precisa de cuidado",
      texto: "",
      itens: ["Demora mais de 3 segundos para abrir no celular", "O botão de contato fica escondido", "As informações estão desatualizadas"],
      legenda: `Salve para conferir depois.\n\n${FECHO}\n\n${HASHTAGS}`,
    };
  }
  if (tipo === "meme") {
    return { ...base, selo: "", titulo: "Cliente: é só um sitezinho simples", texto: "O sitezinho: loja, agenda, área do cliente e Pix", legenda: `Todo site começa simples. 😅\n\n${FECHO}\n\n${HASHTAGS}` };
  }
  const d = depoimentos.find((x) => String(x.id) === r);
  return {
    ...base,
    selo: "Quem contratou",
    titulo: d?.nome ?? "",
    texto: encurta((d?.texto ?? "").replace(/\s+/g, " ").trim(), limiteTexto(tipo)),
    legenda: d ? `${d.nome}${d.negocio ? `, ${d.negocio}` : ""}, sobre o trabalho com a gente.\n\n${FECHO}\n\n${HASHTAGS}` : "",
  };
}

const corta = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** Lê os campos vindos do navegador ou do banco, sem confiar em nada. null: tipo, formato ou referência inválidos. */
export function limparCampos(o: any, depoimentos: DepoimentoPost[]): Campos | null {
  const tipo = o?.tipo as Tipo;
  if (!TIPO_IDS.includes(tipo)) return null;
  const formato = o.formato as Formato;
  if (!FORMATOS_DO[tipo].includes(formato)) return null;
  const refs = referencias(tipo, depoimentos);
  const ref = corta(o.ref, 80);
  if (refs.length ? !refs.some((r) => r.v === ref) : ref) return null;
  const itens = (Array.isArray(o.itens) ? o.itens : []).map((i: unknown) => corta(i, LIMITE.item)).filter(Boolean).slice(0, LIMITE.itens);
  const legenda = String(o.legenda ?? "").replace(/\r\n/g, "\n").trim().slice(0, LIMITE.legenda);
  const imagem = IMAGENS.some((i) => i.v === o.imagem) ? String(o.imagem) : "marca";
  const musica = MUSICA_IDS.includes(o.musica) ? (o.musica as Musica) : "";
  return { tipo, formato, ref, imagem, musica, selo: corta(o.selo, LIMITE.selo), titulo: corta(o.titulo, LIMITE.titulo), texto: corta(o.texto, limiteTexto(tipo)), itens, legenda };
}

/** O que falta para gerar a arte, em palavras. Vazio: pode gerar. */
export function falta(c: Campos): string {
  if (!c.titulo) return c.tipo === "meme" ? "Escreva a situação (parte de cima)." : c.tipo === "depoimento" ? "Escolha um depoimento." : "Escreva o título.";
  if (c.tipo === "meme" && !c.texto) return "Escreva a virada (parte de baixo).";
  if (c.tipo === "depoimento" && !c.texto) return "O depoimento está vazio.";
  if (c.tipo === "dica" && c.itens.length === 0) return "Escreva pelo menos uma dica.";
  return "";
}

/** Nome do arquivo para baixar: midiakest-trabalho-vibecoin-1.jpg */
export const nomeArquivo = (c: Campos, n: number, ext = "jpg") =>
  `midiakest-${c.tipo}-${(c.titulo || c.tipo)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40)}-${n}.${ext}`;
