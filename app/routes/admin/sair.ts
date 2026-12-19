import { redirect } from "react-router";
import type { Route } from "./+types/sair";
import { desligarEste } from "~/lib/avisos.server";
import { logout } from "~/lib/auth.server";

export async function action({ request }: Route.ActionArgs) {
  await desligarEste(request, "agencia");
  return redirect("/admin/login", { headers: { "Set-Cookie": await logout(request) } });
}
export const loader = () => redirect("/admin");
