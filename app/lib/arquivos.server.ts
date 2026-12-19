// Arquivos das conversas, guardados no banco. Quem pode abrir cada um é conferido em routes/arquivo.ts.
import sharp from "sharp";
import { CONVERSA_MAX, ENVIO_MAX, extensao, tamanhoLegivel, type Arquivo } from "./arquivos.ts";
import { gravaBytes, linhas } from "./db.server.ts";

/** Lê o formulário sem deixar um envio enorme ocupar a memória. null: passou do limite. */
export async function lerFormulario(request: Request): Promise<FormData | null> {
  const t = Number(request.headers.get("content-length") ?? NaN);
  const comArquivos = (request.headers.get("content-type") ?? "").startsWith("multipart/");
  if (comArquivos ? !(t <= ENVIO_MAX + 200_000) : t > 500_000) return null;
  return request.formData();
}
export const ENVIO_GRANDE = `O envio passou de ${tamanhoLegivel(ENVIO_MAX)}. Mande menos arquivos por vez.`;
export const arquivosDo = (f: FormData) => f.getAll("arquivos").filter((a): a is File => a instanceof File && (a.size > 0 || a.name !== ""));

// O servidor tem pouca memória: uma imagem de cada vez, sem guardar nada entre elas.
sharp.cache(false);
sharp.concurrency(1);
const FOTOS = ["jpg", "jpeg", "png", "webp", "gif"];
export interface Pronto {
  nome: string;
  tipo: string;
  dados: Buffer;
  mini: Buffer | null;
}
/** A miniatura também é a conferência: só o que abre como imagem é mostrado como imagem. O resto só baixa. */
export async function prepararArquivo(a: File): Promise<Pronto> {
  const dados = Buffer.from(await a.arrayBuffer());
  const nome = a.name.replace(/[\u0000-\u001f\u007f"\\/]/g, "_").slice(-160);
  if (FOTOS.includes(extensao(nome)))
    try {
      const img = sharp(dados, { limitInputPixels: 50_000_000 });
      const { format } = await img.metadata();
      if (format && ["jpeg", "png", "webp", "gif"].includes(format)) return { nome, tipo: `image/${format}`, dados, mini: await img.rotate().resize(560, 560, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer() };
    } catch {
      // não é uma imagem de verdade: fica como arquivo para baixar
    }
  return { nome, tipo: "application/octet-stream", dados, mini: null };
}
export const gravarArquivo = (mensagemId: number, a: Pronto) => gravaBytes("INSERT INTO arquivos (mensagem_id, nome, tipo, tamanho, mini, dados) VALUES (?,?,?,?,?,?)", [mensagemId, a.nome, a.tipo, a.dados.length, a.mini, a.dados]);

export async function cabeNaConversa(coluna: "briefing_id" | "chamado_id", id: number, bytes: number) {
  const [r] = await linhas(`SELECT COALESCE(SUM(a.tamanho), 0) AS n FROM arquivos a JOIN mensagens m ON m.id = a.mensagem_id WHERE m.${coluna} = ?`, [id]);
  return Number(r.n) + bytes <= CONVERSA_MAX;
}
export async function arquivosDas(mensagens: number[]): Promise<Map<number, Arquivo[]>> {
  const m = new Map<number, Arquivo[]>();
  if (!mensagens.length) return m;
  for (const a of await linhas(`SELECT id, mensagem_id, nome, tamanho, mini IS NOT NULL AS imagem FROM arquivos WHERE mensagem_id IN (${mensagens.map(() => "?").join(",")}) ORDER BY id`, mensagens))
    m.set(a.mensagem_id, [...(m.get(a.mensagem_id) ?? []), { id: a.id, nome: a.nome, tamanho: a.tamanho, imagem: Boolean(a.imagem) }]);
  return m;
}

/** De quem é o arquivo, sem os bytes. */
export async function donoDoArquivo(id: number) {
  const [a] = await linhas(
    `SELECT a.nome, a.tipo, a.mini IS NOT NULL AS imagem, m.briefing_id, m.chamado_id, COALESCE(b.cliente_id, h.cliente_id) AS cliente_id, h.responsavel
     FROM arquivos a JOIN mensagens m ON m.id = a.mensagem_id LEFT JOIN briefings b ON b.id = m.briefing_id LEFT JOIN chamados h ON h.id = m.chamado_id WHERE a.id = ?`,
    [id],
  );
  return a ? { nome: a.nome as string, tipo: a.tipo as string, imagem: Boolean(a.imagem), briefing: a.briefing_id as number | null, chamado: a.chamado_id as number | null, cliente: a.cliente_id as number | null, responsavel: a.responsavel as number | null } : null;
}
export const bytesDoArquivo = async (id: number, mini: boolean): Promise<Buffer> => (await linhas(`SELECT ${mini ? "mini" : "dados"} AS d FROM arquivos WHERE id = ?`, [id]))[0].d;
