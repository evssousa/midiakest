import { redirect } from "react-router";
import type { Route } from "./+types/sair";
import { esquecerConversa } from "~/lib/assistente.server";
import { exigirOrigem, sair } from "~/lib/cliente.server";

export async function action({ request }: Route.ActionArgs) {
  exigirOrigem(request);
  // Computador compartilhado: a conversa com o assistente sai junto.
  const headers = new Headers({ "Set-Cookie": await sair(request) });
  headers.append("Set-Cookie", esquecerConversa());
  return redirect("/cliente/entrar", { headers });
}
export const loader = () => redirect("/cliente");
