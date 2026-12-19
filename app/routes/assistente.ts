// Endereço que a conversa usa: GET devolve o que já foi dito, POST responde uma pergunta. Sem tela.
import type { Route } from "./+types/assistente";
import { estadoAssistente, perguntar } from "~/lib/assistente.server";
import { clientIp, sameOrigin } from "~/lib/auth.server";
import { limite } from "~/lib/limite.server";

const passou = limite(40, 3600_000);
const nada = { "Cache-Control": "no-store" };

export const loader = async ({ request }: Route.LoaderArgs) => Response.json(await estadoAssistente(request), { headers: nada });

export async function action({ request }: Route.ActionArgs) {
  const erro = (status: number, texto: string) => Response.json({ erro: texto }, { status, headers: nada });
  if (!sameOrigin(request)) return erro(403, "Abra a ajuda pelo site e envie de novo.");
  if (Number(request.headers.get("content-length") ?? 0) > 10_000) return erro(413, "A pergunta ficou grande demais. Encurte e envie de novo.");
  if (passou(clientIp(request))) return erro(429, "Foram muitas perguntas seguidas. Espere um pouco ou fale com uma pessoa da agência.");
  const corpo = (await request.json().catch(() => null)) as { texto?: unknown } | null;
  try {
    const r = await perguntar(request, typeof corpo?.texto === "string" ? corpo.texto : "");
    if ("erro" in r) return erro(r.status, r.erro);
    return Response.json({ fala: r.fala }, { headers: r.cookie ? { ...nada, "Set-Cookie": r.cookie } : nada });
  } catch (e) {
    console.error("[assistente]", (e as Error).message);
    return erro(500, "O assistente não conseguiu responder agora. Tente de novo em alguns minutos.");
  }
}
