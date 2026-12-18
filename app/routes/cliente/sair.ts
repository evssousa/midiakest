import { redirect } from "react-router";
import type { Route } from "./+types/sair";
import { exigirOrigem, sair } from "~/lib/cliente.server";

export async function action({ request }: Route.ActionArgs) {
  exigirOrigem(request);
  return redirect("/cliente/entrar", { headers: { "Set-Cookie": await sair(request) } });
}
export const loader = () => redirect("/cliente");
