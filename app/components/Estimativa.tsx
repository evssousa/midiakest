// O resultado da simulação: valor nos dois formatos e o que entrou na conta.
import { faixa, mensalidade, reais, type Estimativa } from "~/lib/precos";

interface Props {
  e: Estimativa | null | undefined;
  tipo?: unknown;
  plano?: unknown;
  detalhes?: boolean;
  grande?: boolean;
  /** Só os valores, para a lateral do briefing. */
  compacto?: boolean;
  titulo?: string;
  nota?: string;
}

export function PainelEstimativa({ e, tipo, plano, detalhes, grande, compacto, titulo = "Simulação de valor", nota = "É uma simulação. O valor final vai na proposta, depois que a gente ler o seu pedido." }: Props) {
  const num = `numero font-medium tracking-[-0.035em] leading-[1.1] ${grande ? "text-[clamp(1.75rem,2.6vw,2.5rem)]" : compacto ? "text-xl" : "text-2xl"}`;
  return (
    <div>
      <h2 className={grande ? "t3" : "text-lg"}>{titulo}</h2>
      {!e ? (
        <p className="mt-3 text-nevoa">{tipo && tipo !== "outro" ? "O valor deste tipo de projeto vai na proposta." : "Escolha o tipo de projeto para ver o valor."}</p>
      ) : (
        <>
          {plano !== "gestao" && (
            <div className={compacto ? "mt-3" : "mt-5"}>
              <p className="text-nevoa">Site entregue, em duas parcelas</p>
              <p key={`e${e.entrega.de}${e.aberta}`} className={num}>
                {faixa(e.entrega, e.aberta)}
              </p>
            </div>
          )}
          {plano !== "entrega" && (
            <div className={compacto ? "mt-3" : "mt-5"}>
              <p className="text-nevoa">{compacto ? "Site cuidado, entrada" : "Site cuidado, entrada e mensalidade"}</p>
              <p key={`g${e.gestao.de}${e.aberta}`} className={num}>
                {e.gestao.ate ? faixa(e.gestao, e.aberta) : "Sem entrada"}
              </p>
              <p className="mt-1 text-verde">{mensalidade(e.gestao.mensal)}</p>
            </div>
          )}
          {detalhes && (
            <dl className="mt-7 grid gap-2 border-t border-[#3a453e] pt-5 text-[1rem]">
              {e.itens.map((i) => (
                <div key={i.l} className="flex justify-between gap-5">
                  <dt>{i.l}</dt>
                  <dd className="shrink-0 text-right text-nevoa">
                    {i.valor ? reais(i.valor) : i.mensal && plano !== "entrega" ? "" : "Incluído"}
                    {i.mensal > 0 && plano !== "entrega" && <span className="block">{reais(i.mensal)}/mês</span>}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {!compacto && e.analise.length > 0 && (
            <p className="mt-5 text-[1rem]">
              <span className="text-nevoa">Fora da conta, com valor na proposta: </span>
              {e.analise.join(", ")}.
            </p>
          )}
          {!compacto && <p className="mt-5 text-[0.975rem] text-nevoa">{nota}</p>}
        </>
      )}
    </div>
  );
}
