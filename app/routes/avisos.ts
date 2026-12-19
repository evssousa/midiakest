// Liga e desliga os avisos de um aparelho. O GET devolve a chave pública que o navegador precisa.
import type { Route } from "./+types/avisos";
import { exigir } from "~/lib/auth.server";
import { chavePublica, desligarAparelho, ligarAparelho } from "~/lib/avisos.server";
import { exigirCliente } from "~/lib/cliente.server";

export const loader = async () => Response.json({ chave: await chavePublica() });

export async function action({ request }: Route.ActionArgs) {
  if (Number(request.headers.get("content-length") ?? 0) > 5000) return new Response(null, { status: 413 });
  const c = ((await request.clone().json().catch(() => null)) ?? {}) as { lado?: unknown; aparelho?: unknown; desligar?: unknown };
  const cliente = c.lado === "cliente";
  // Só aceita de quem está dentro da conta: exigir e exigirCliente também conferem a origem.
  const dono = cliente ? { cliente: (await exigirCliente(request)).id } : { funcionario: (await exigir(request)).id };
  if (typeof c.desligar === "string") {
    await desligarAparelho(cliente ? "cliente" : "agencia", c.desligar);
    return new Response(null, { status: 204 });
  }
  const ok = await ligarAparelho(dono, (c.aparelho && typeof c.aparelho === "object" ? c.aparelho : {}) as Parameters<typeof ligarAparelho>[1]);
  return new Response(null, { status: ok ? 204 : 400 });
}
