import { Link } from "react-router";
import type { Route } from "./+types/chamados";
import { Novas } from "~/components/Painel";
import { requireAdmin } from "~/lib/auth.server";
import { todosChamados } from "~/lib/conversa.server";
import { data, dataHora } from "~/lib/datas";
import { CHAMADO } from "~/lib/pedidos";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  return { chamados: await todosChamados() };
}

export default function Chamados({ loaderData }: Route.ComponentProps) {
  const { chamados } = loaderData;
  return (
    <>
      <h1 className="t2">Chamados</h1>
      {chamados.length === 0 ? (
        <p className="lide mt-8 text-cinza">Nenhum chamado. As mensagens de clientes e de visitantes do site aparecem aqui.</p>
      ) : (
        <ul className="mt-8 border-t-2 border-preto">
          {chamados.map((h) => (
            <li key={h.id} className="border-b border-linha">
              <Link to={`/admin/chamados/${h.id}`} className="grid gap-x-6 gap-y-1 py-4 hover:bg-menta md:grid-cols-[1.6fr_1fr_7rem_14rem] md:items-center md:px-3">
                <span className="flex min-w-0 items-center gap-3 text-lg font-semibold break-words">
                  {h.assunto}
                  {h.novas > 0 && <Novas n={h.novas} rotulo="mensagens novas" />}
                </span>
                <span>
                  {h.cliente}
                  {(h.empresa || !h.clienteId) && <span className="block text-[0.95rem] text-cinza">{h.empresa || "Sem conta, pelo site"}</span>}
                </span>
                <time dateTime={h.atualizadoEm} title={dataHora(h.atualizadoEm)} className="text-cinza">
                  {data(h.atualizadoEm)}
                </time>
                <span className={`justify-self-start px-3 py-1 font-semibold ${h.status === "aberto" ? "bg-verde" : "bg-menta"}`}>{h.status === "aberto" ? "Esperando você" : CHAMADO[h.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
