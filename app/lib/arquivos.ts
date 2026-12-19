// Regras dos arquivos enviados nas conversas. Usadas no navegador (avisar antes) e no servidor (valer de verdade).
export const ARQUIVO_MAX = 10 * 1024 * 1024;
export const ENVIO_MAX = 25 * 1024 * 1024;
export const ARQUIVOS_POR_ENVIO = 5;
/** Espaço de cada conversa. */
export const CONVERSA_MAX = 200 * 1024 * 1024;
export const EXTENSOES = "jpg jpeg png webp gif heic svg pdf doc docx xls xlsx csv ppt pptx txt zip rar ai psd eps otf ttf mp4 mov mp3".split(" ");
export const ACEITA = EXTENSOES.map((e) => `.${e}`).join(",");

export interface Arquivo {
  id: number;
  nome: string;
  tamanho: number;
  imagem: boolean;
}
export const tamanhoLegivel = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`);
export const extensao = (nome: string) => /\.([a-z0-9]{1,5})$/i.exec(nome)?.[1].toLowerCase() ?? "";

export function erroArquivos(l: { name: string; size: number }[]): string | null {
  if (l.length > ARQUIVOS_POR_ENVIO) return `Envie até ${ARQUIVOS_POR_ENVIO} arquivos por vez.`;
  for (const a of l) {
    if (!EXTENSOES.includes(extensao(a.name))) return `O arquivo "${a.name}" é de um tipo que não aceitamos. Coloque em um arquivo ZIP e envie de novo.`;
    if (!a.size) return `O arquivo "${a.name}" está vazio.`;
    if (a.size > ARQUIVO_MAX) return `O arquivo "${a.name}" passa de ${tamanhoLegivel(ARQUIVO_MAX)}. Envie um link do Google Drive no lugar dele.`;
  }
  return l.reduce((s, a) => s + a.size, 0) > ENVIO_MAX ? `Os arquivos juntos passam de ${tamanhoLegivel(ENVIO_MAX)}. Envie em partes.` : null;
}
