import { Link } from "react-router";
import type { Route } from "./+types/chamados";
import { Novas } from "~/components/Painel";
import { exigir, numeroDe } from "~/lib/auth.server";
import { mediaDasNotas, todosChamados } from "~/lib/conversa.server";
import { data, dataHora } from "~/lib/datas";
import { colegas } from "~/lib/equipe.server";
import { CHAMADO } from "~/lib/pedidos";

export async function loader({ request }: Route.LoaderArgs) {
  const eu = await exigir(request);
  const geral = eu.acessos.includes("chamados");
  const [todos, equipe, notas] = await Promise.all([todosChamados(), colegas(), geral ? mediaDasNotas() : null]);
  // Sem o acesso Ajuda, a pessoa vê só os que passaram para ela.
  const vistos = geral ? todos : todos.filter((h) => h.responsavel === numeroDe(eu));
  if (!geral && !vistos.length) throw new Response("Sem acesso", { status: 403 });
  return {
    geral, notas,
    chamados: vistos.map(({ id, assunto, novas, cliente, clienteId, empresa, atualizadoEm, status, nota, responsavel }) => ({
      id, assunto, novas, cliente, empresa, atualizadoEm, status, nota, semConta: clienteId === null,
      comigo: responsavel === numeroDe(eu), com: equipe.find((c) => c.id === responsavel)?.nome ?? "",
    })),
  };
}

export default function Chamados({ loaderData }: Route.ComponentProps) {
  const { chamados, geral, notas } = loaderData;
  return (
    <>
      <h1 className="t2">Ajuda</h1>
      {geral ? (
        <p className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
          {notas && <span>Nota média de {notas.media.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} em {notas.n === 1 ? "1 avaliação" : `${notas.n} avaliações`} dos últimos 90 dias</span>}
          <Link to="/admin/respostas" className="ligacao">
            Respostas prontas
          </Link>
        </p>
      ) : (
        <p className="lide mt-4 text-cinza">Os pedidos de ajuda que passaram para você.</p>
      )}
      {chamados.length === 0 ? (
        <p className="lide mt-8 text-cinza">Nenhum pedido de ajuda. As mensagens de clientes e de visitantes do site aparecem aqui.</p>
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
                  {(h.empresa || h.semConta) && <span className="block text-[0.95rem] text-cinza">{h.empresa || "Sem conta, pelo site"}</span>}
                  {h.com && <span className="block text-[0.95rem] text-cinza">{h.comigo ? "Com você" : `Com ${h.com}`}</span>}
                  {h.nota && <span className="block text-[0.95rem] text-cinza">Nota {h.nota}</span>}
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
