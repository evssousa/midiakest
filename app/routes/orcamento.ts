// Calcula o orçamento no fim do briefing. A conta fica no servidor: a tabela de preços nunca vai para o navegador do cliente.
import { data } from "react-router";
import type { Route } from "./+types/orcamento";
import { clientIp, sameOrigin } from "~/lib/auth.server";
import { limpar } from "~/lib/briefing";
import { limite } from "~/lib/limite.server";
import { calcular, type Estimativa } from "~/lib/precos";
import { foraDoSite, precosPublicos } from "~/lib/store.server";

/** `e` nulo: este projeto não tem preço na tabela, o valor vai na proposta. */
export type Orcamento = { ok: true; e: Estimativa | null } | { ok: false };

/** Folga de sobra para quem muda o briefing várias vezes, sem deixar um robô levantar a tabela. */
const passouDoLimite = limite(60, 3600_000);

export async function action({ request }: Route.ActionArgs) {
  const falha = (status: number) => data<Orcamento>({ ok: false }, { status });
  if (!sameOrigin(request)) return falha(403);
  if (Number(request.headers.get("content-length") ?? 0) > 10_000) return falha(413);
  if (passouDoLimite(clientIp(request))) return falha(429);
  const respostas = await request.json().catch(() => null);
  const [precos, fora] = await Promise.all([precosPublicos(), foraDoSite()]);
  if (!precos) return falha(503);
  return data<Orcamento>({ ok: true, e: calcular(limpar(respostas, fora), precos) });
}

export const loader = () => data(null, { status: 404 });
