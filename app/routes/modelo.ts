// O exemplo é um arquivo em public/modelos/<código>/, servido com a barra no fim. Sem a barra, cai aqui.
import { data, redirect } from "react-router";
import type { Route } from "./+types/modelo";
import { modeloPorId } from "~/lib/modelos";

export function loader({ params }: Route.LoaderArgs) {
  const m = modeloPorId(params.id);
  if (!m) throw data(null, { status: 404 });
  return redirect(`/modelos/${m.id}/index.html`, 301);
}
