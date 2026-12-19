// Depoimentos de clientes com projeto concluído. Só vai para o site com a autorização da pessoa e a publicação da agência.
import { iso, linhas, muda, temBanco } from "./db.server.ts";

export interface Depoimento {
  briefingId: number;
  nome: string;
  negocio: string;
  texto: string;
  autoriza: boolean;
  publicado: boolean;
  criadoEm: string;
}
const ler = (d: Awaited<ReturnType<typeof linhas>>[number]): Depoimento => ({ briefingId: d.briefing_id, nome: d.nome, negocio: d.negocio, texto: d.texto, autoriza: Boolean(d.autoriza), publicado: Boolean(d.publicado), criadoEm: iso(d.criado_em) });
export const depoimentoDo = async (briefingId: number): Promise<Depoimento | null> => {
  const [d] = await linhas("SELECT * FROM depoimentos WHERE briefing_id = ?", [briefingId]);
  return d ? ler(d) : null;
};
export const listarDepoimentos = async () => (await linhas("SELECT * FROM depoimentos ORDER BY criado_em DESC LIMIT 200")).map(ler);

/** Texto novo sai do site até a agência ler de novo. */
export const gravarDepoimento = (briefingId: number, d: Pick<Depoimento, "nome" | "negocio" | "texto" | "autoriza">) =>
  muda(
    `INSERT INTO depoimentos (briefing_id, nome, negocio, texto, autoriza, criado_em) VALUES (?,?,?,?,?,UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE nome = VALUES(nome), negocio = VALUES(negocio), texto = VALUES(texto), autoriza = VALUES(autoriza), publicado = 0, criado_em = VALUES(criado_em)`,
    [briefingId, d.nome, d.negocio, d.texto, Number(d.autoriza)],
  );
/** O cliente muda de ideia: sai do site na hora. */
export const retirarDepoimento = (briefingId: number) => muda("UPDATE depoimentos SET autoriza = 0, publicado = 0 WHERE briefing_id = ?", [briefingId]);
export const publicarDepoimento = async (briefingId: number, sim: boolean) => (await muda("UPDATE depoimentos SET publicado = ? WHERE briefing_id = ? AND (autoriza = 1 OR ? = 0)", [Number(sim), briefingId, Number(sim)])).affectedRows > 0;

/** Para a página inicial. Sem banco ou com erro, o site segue sem a seção. */
export async function depoimentosPublicos() {
  if (!temBanco()) return [];
  try {
    return (await linhas("SELECT * FROM depoimentos WHERE publicado = 1 AND autoriza = 1 ORDER BY criado_em DESC LIMIT 6")).map(ler).map(({ nome, negocio, texto }) => ({ nome, negocio, texto }));
  } catch (e) {
    console.error("[depoimentos]", (e as Error).message);
    return [];
  }
}
