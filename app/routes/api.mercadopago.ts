// Aviso do Mercado Pago (evento "Order"). Nunca confia no corpo: consulta a order na API antes de dar baixa.
import type { Route } from "./+types/api.mercadopago";
import { clientIp } from "~/lib/auth.server";
import { limite } from "~/lib/limite.server";
import { assinaturaValida, mpLigado, processarOrder } from "~/lib/mercadopago.server";

const semAssinatura = limite(30, 60_000);
const ok = () => new Response("ok", { headers: { "Cache-Control": "no-store" } });
export const loader = () => ok();

export async function action({ request }: Route.ActionArgs) {
  if (!mpLigado()) return ok();
  const q = new URL(request.url).searchParams;
  const corpo = (await request.json().catch(() => null)) as { type?: string; data?: { id?: string | number } } | null;
  const id = String(q.get("data.id") ?? corpo?.data?.id ?? "");
  if ((q.get("type") ?? corpo?.type) !== "order" || !id) return ok();
  // Aviso sem assinatura válida ainda é conferido na API, mas com limite por endereço.
  if (assinaturaValida(request, id) !== true && semAssinatura(clientIp(request))) return new Response("limite", { status: 429 });
  try {
    return new Response(await processarOrder(id));
  } catch (e) {
    console.error("[mercadopago] aviso:", (e as Error).message);
    return new Response("erro", { status: 500 }); // o Mercado Pago tenta de novo
  }
}
