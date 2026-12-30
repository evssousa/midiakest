// Página inicial do painel: uma lista só, com tudo o que espera pela pessoa.
import { Link, redirect } from "react-router";
import type { Route } from "./+types/inicio";
import { inicioDe } from "~/lib/acessos";
import { exigir } from "~/lib/auth.server";
import { filaDe } from "~/lib/fila.server";

export async function loader({ request }: Route.LoaderArgs) {
  const eu = await exigir(request);
  if (!eu.acessos.includes("pedidos")) throw redirect(inicioDe(eu.acessos));
  return filaDe(eu);
}

export default function Inicio({ loaderData }: Route.ComponentProps) {
  const { fila, comCliente, comEquipe } = loaderData;
  return (
    <>
      <h1 className="t2">{fila.length ? "Esperando você" : "Tudo em dia"}</h1>
      <p className="lide mt-4 text-cinza">{fila.length === 0 ? "Nada espera por você agora." : fila.length === 1 ? "Uma coisa para resolver." : `${fila.length} coisas para resolver.${fila[0].urgente ? " As urgentes vêm primeiro." : ""}`}</p>
      {fila.length > 0 && (
        <ul className="mt-9 border-t-2 border-preto">
          {fila.map((e) => (
            <li key={e.chave} className="border-b border-linha">
              <Link to={e.to} className="group grid gap-x-8 gap-y-3 py-5 hover:bg-menta md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:px-4">
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-[0.95rem] text-cinza">{e.tipo}</span>
                    {e.urgente && <span className="bg-erro px-2.5 text-[0.95rem] leading-7 font-semibold text-white">{e.urgente}</span>}
                  </span>
                  <span className="mt-0.5 block text-xl font-semibold tracking-[-0.02em] break-words">{e.titulo}</span>
                  <span className="mt-0.5 block max-w-[46rem] break-words">{e.texto}</span>
                </span>
                <span className="btn btn-preto btn-p mx-1 justify-self-start md:min-w-52">{e.botao}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-9 flex flex-wrap gap-x-8 gap-y-2">
        {comCliente > 0 && (
          <Link to="/admin/pedidos?ver=cliente" className="ligacao py-2">
            {comCliente === 1 ? "1 pedido esperando o cliente" : `${comCliente} pedidos esperando o cliente`}
          </Link>
        )}
        {comEquipe > 0 && (
          <Link to="/admin/pedidos?ver=equipe" className="ligacao py-2">
            {comEquipe === 1 ? "1 pedido com outra pessoa da equipe" : `${comEquipe} pedidos com outra pessoa da equipe`}
          </Link>
        )}
        <Link to="/admin/pedidos?ver=todos" className="ligacao py-2">
          Ver todos os pedidos
        </Link>
      </p>
    </>
  );
}
