// Os dois formatos de contratação, com o desenho de como o pagamento acontece ao longo do tempo.
import { Link } from "~/components/Elo";
import { PLANOS } from "~/lib/site";
import { useSimulador } from "./Casca";
import { Lista } from "./ui";

function Pagamento({ mensal }: { mensal: boolean }) {
  return (
    <div>
      <div className="pago" aria-hidden="true">
        {mensal ? (
          <>
            <i style={{ width: "13%", height: "60%" }} />
            <i style={{ width: "13%", height: "60%" }} />
            {[0, 1, 2, 3, 4, 5].map((m) => (
              <i key={m} style={{ width: "8%", height: "24%" }} />
            ))}
          </>
        ) : (
          <>
            <i style={{ width: "30%", height: "90%" }} />
            <i style={{ width: "30%", height: "90%" }} />
          </>
        )}
      </div>
      <p className="mt-3 text-[0.975rem] opacity-80">{mensal ? "Entrada em duas parcelas, depois um valor por mês" : "Duas parcelas, e acabou"}</p>
    </div>
  );
}

export function Formatos() {
  const simulador = useSimulador();
  return (
    <>
    <div className="mt-12 grid gap-6 lg:grid-cols-2">
      {PLANOS.map((p, k) => (
        <article key={p.id} className={`grid content-start gap-7 p-[clamp(1.5rem,4vw,3rem)] ${k ? "escuro" : "claro border-2 border-preto"}`}>
          <div>
            <h3 className="text-[clamp(2.2rem,4.4vw,4rem)]">{p.nome}</h3>
            <p className={`mt-2 text-xl font-semibold ${k ? "text-verde" : "text-verde-escuro"}`}>{p.pagamento}</p>
          </div>
          <Pagamento mensal={p.id === "gestao"} />
          <p className="text-[1.125rem]">{p.resumo}</p>
          <Lista itens={p.itens} />
          <p className={k ? "text-nevoa" : "text-cinza"}>
            {p.ideal} {p.preco || "O valor do seu projeto vai na proposta."}
          </p>
          <Link to={`/briefing?plano=${p.id}`} className={`btn justify-self-start ${k ? "" : "btn-preto"}`}>
            {p.cta}
          </Link>
        </article>
      ))}
    </div>
    {simulador && (
      <p className="lide mt-8">
        Quer uma ideia do valor agora?{" "}
        <Link to="/simular" className="ligacao">
          Simule o preço do seu site
        </Link>
      </p>
    )}
    </>
  );
}
