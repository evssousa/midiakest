// Chamada só pelo próprio servidor, com um segredo criado a cada início (server-app.js).
import type { Route } from "./+types/api.rotina";
import { rotina } from "~/lib/rotina.server";

export const loader = () => new Response(null, { status: 404 });
export async function action({ request }: Route.ActionArgs) {
  const segredo = process.env.ROTINA_SEGREDO;
  if (!segredo || request.headers.get("x-rotina") !== segredo) return new Response(null, { status: 404 });
  await rotina();
  return new Response("ok");
}
