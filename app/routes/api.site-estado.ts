// O site de um cliente pergunta se pode ficar no ar (docs/ecossistema.md). Responde só isso.
import type { Route } from "./+types/api.site-estado";
import { estadoPorChave } from "~/lib/sites.server";

export async function loader({ request }: Route.LoaderArgs) {
  const chave = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  const r = await estadoPorChave(chave, Number(new URL(request.url).searchParams.get("visitas") ?? 0));
  return Response.json(r ?? { erro: "chave desconhecida" }, { status: r ? 200 : 401, headers: { "Cache-Control": "no-store" } });
}
