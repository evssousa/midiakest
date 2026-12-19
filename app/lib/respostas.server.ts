// Respostas prontas da equipe. {nome}, {empresa} e {protocolo} são trocados na hora de usar.
import { linhas, muda } from "./db.server.ts";

export interface RespostaPronta {
  id: number;
  titulo: string;
  texto: string;
}
export const listarRespostas = async (): Promise<RespostaPronta[]> => (await linhas("SELECT * FROM respostas_prontas ORDER BY titulo, id")).map((r) => ({ id: r.id, titulo: r.titulo, texto: r.texto }));
/** id 0 cria. */
export const salvarResposta = (r: RespostaPronta) => (r.id ? muda("UPDATE respostas_prontas SET titulo = ?, texto = ? WHERE id = ?", [r.titulo, r.texto, r.id]) : muda("INSERT INTO respostas_prontas (titulo, texto) VALUES (?,?)", [r.titulo, r.texto]));
export const apagarResposta = (id: number) => muda("DELETE FROM respostas_prontas WHERE id = ?", [id]);

/** Prontas para colar, com os dados desta conversa. Um campo sem valor some sem deixar o código na tela. */
export async function respostasPara(d: { nome: string; empresa: string; protocolo: string }): Promise<RespostaPronta[]> {
  const v: Record<string, string> = { nome: d.nome.split(" ")[0], empresa: d.empresa, protocolo: d.protocolo };
  return (await listarRespostas()).map((r) => ({ ...r, texto: r.texto.replace(/\{(nome|empresa|protocolo)\}/g, (_, k) => v[k]) }));
}
