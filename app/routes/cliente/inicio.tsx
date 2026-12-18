import { Link } from "react-router";
import type { Route } from "./+types/inicio";
import { exigirCliente } from "~/lib/cliente.server";
import { pedidosDoCliente } from "~/lib/conversa.server";
import { data } from "~/lib/datas";
import { situacao } from "~/lib/pedidos";
import { TIPO_LABEL, type TipoId } from "~/lib/site";

export async function loader({ request }: Route.LoaderArgs) {
  const c = await exigirCliente(request);
  return { nome: c.nome.split(" ")[0], pedidos: await pedidosDoCliente(c.id) };
}

export default function Inicio({ loaderData }: Route.ComponentProps) {
  const { nome, pedidos } = loaderData;
  // Primeiro o que depende do cliente.
  const ordem = [...pedidos].sort((a, b) => Number(situacao(b.status).vez === "cliente") - Number(situacao(a.status).vez === "cliente"));
  return (
    <div className="caixa py-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className="t2">Olá, {nome}</h1>
        <Link to="/briefing" className="btn btn-preto mr-1">
          Pedir outro projeto
        </Link>
      </div>
      {pedidos.length === 0 ? (
        <p className="lide mt-8 text-cinza">Você ainda não tem pedidos nesta conta. Preencha o briefing e ele aparece aqui.</p>
      ) : (
        <ul className="mt-10 grid gap-5">
          {ordem.map((p) => {
            const s = situacao(p.status);
            const vez = s.vez === "cliente";
            return (
              <li key={p.id}>
                <Link to={`/cliente/pedido/${p.protocolo}`} className={`group grid gap-x-10 gap-y-4 p-[clamp(1.5rem,3vw,2.5rem)] md:grid-cols-[1fr_1.2fr] md:items-center ${vez ? "bg-verde" : "bg-menta"}`}>
                  <span>
                    <span className="t3 block font-medium break-words group-hover:underline">{p.empresa}</span>
                    <span className="mt-1.5 block">
                      {TIPO_LABEL[p.tipo as TipoId] ?? "Projeto a definir"}, pedido em {data(p.criadoEm)}
                    </span>
                  </span>
                  <span>
                    <span className="flex flex-wrap items-center gap-3 text-xl font-semibold">
                      {s.l}
                      {p.novas > 0 && <span className="bg-preto px-2.5 text-[0.95rem] leading-7 text-white">{p.novas === 1 ? "1 recado novo" : `${p.novas} recados novos`}</span>}
                    </span>
                    <span className="mt-1 block">{s.txt}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
