// Parcelas e mensalidades do cliente.
import { Link } from "react-router";
import type { Route } from "./+types/financeiro";
import { LinhaCobranca } from "~/components/Contratacao";
import { exigirCliente } from "~/lib/cliente.server";
import { cobrancasDoCliente, garantirMensalidades } from "~/lib/contratacao.server";

export async function loader({ request }: Route.LoaderArgs) {
  const c = await exigirCliente(request);
  await garantirMensalidades();
  return { lista: await cobrancasDoCliente(c.id) };
}

export default function Financeiro({ loaderData }: Route.ComponentProps) {
  const abertas = loaderData.lista.filter((c) => c.status === "aberta");
  const pagas = loaderData.lista.filter((c) => c.status === "paga");
  return (
    <div className="caixa py-12">
      <h1 className="t2">Financeiro</h1>
      {abertas.length === 0 ? (
        <p className="lide mt-8 text-cinza">{pagas.length ? "Você está em dia. Nada para pagar agora." : "Nada para pagar agora. As parcelas aparecem aqui depois que você assina o termo de trabalho."}</p>
      ) : (
        <ul className="mt-10 max-w-[60rem] border-t-2 border-preto">
          {abertas.map((c) => (
            <LinhaCobranca key={c.id} c={c} empresa>
              <Link to={`/cliente/financeiro/${c.id}`} className={c.informadoEm ? "ligacao justify-self-start" : "btn btn-preto mx-1 justify-self-start"}>
                {c.informadoEm ? "Ver os dados" : "Pagar"}
              </Link>
            </LinhaCobranca>
          ))}
        </ul>
      )}
      {pagas.length > 0 && (
        <section className="mt-14 max-w-[60rem]">
          <h2 className="t3 mb-4">Pagas</h2>
          <ul className="border-t-2 border-preto">
            {pagas.map((c) => (
              <LinhaCobranca key={c.id} c={c} empresa recibo="/cliente" />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
