// O resultado da simulação: os dois formatos, como cada um é pago e o que entrou na conta.
import { faixa, mensalidade, reais, type Estimativa } from "~/lib/precos";

interface Props {
  e: Estimativa | null | undefined;
  tipo?: unknown;
  detalhes?: boolean;
  grande?: boolean;
  /** Versão curta, para a lateral do briefing. */
  compacto?: boolean;
  /** Já abre a explicação da conta. */
  explicar?: boolean;
  titulo?: string;
  nota?: string;
}

type Faixa = { de: number; ate: number };
/** Cada uma das duas parcelas iguais, com a mesma faixa do total. */
const metade = (v: Faixa): Faixa => ({ de: Math.ceil(v.de / 2), ate: Math.ceil(v.ate / 2) });
const noMeio = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

function Formato({ nome, v, aberta, mensal, num, compacto }: { nome: string; v: Faixa; aberta: boolean; mensal: number | null; num: string; compacto?: boolean }) {
  const parcela = faixa(metade(v), aberta);
  const linhas = [
    ...(v.ate ? [["1ª parcela, para começar", parcela], ["2ª parcela, quando você aprova o protótipo", parcela]] : []),
    ["Depois que o site está no ar", mensalidade(mensal)],
  ];
  return (
    <div className={compacto ? "mt-3" : "mt-6"}>
      <p className="text-nevoa">{nome}</p>
      <p key={`${v.de}${v.ate}${aberta}`} className={num}>
        {v.ate ? faixa(v, aberta) : "Sem entrada"}
      </p>
      {compacto ? (
        <p className="mt-1 text-[0.95rem] text-verde">
          {v.ate > 0 && `2 parcelas, ${noMeio(parcela)} cada. `}
          {mensal !== 0 && `Depois, ${noMeio(mensalidade(mensal)).replace("r$", "R$")}.`}
          {mensal === 0 && "Sem mensalidade."}
        </p>
      ) : (
        <dl className="mt-3 grid gap-1.5 text-[1rem]">
          {linhas.map(([t, d]) => (
            <div key={t} className="flex flex-wrap justify-between gap-x-5">
              <dt className="text-nevoa">{t}</dt>
              <dd className="font-medium">{d}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function Explicacao({ e, aberto }: { e: Estimativa; aberto?: boolean }) {
  const pct = e.entrega.de ? Math.round((e.gestao.de / e.entrega.de) * 100) : 100;
  const itens = [
    ["O valor", `Somamos o tipo de projeto e o que você marcou. ${e.aberta ? "“A partir de” aparece quando uma parte do projeto precisa de análise: ela recebe o valor na proposta." : e.entrega.ate > e.entrega.de ? "O primeiro valor é essa soma. O segundo deixa uma folga para detalhes que só aparecem na conversa." : ""}`],
    ["Site entregue", "Você paga o projeto em duas parcelas iguais: uma para começar e outra quando aprova o protótipo. Recebe os arquivos, cuida da hospedagem e não tem mensalidade."],
    ["Site cuidado", `${!e.gestao.ate ? "Não tem entrada." : pct < 100 ? `A entrada é ${pct}% do valor do projeto, também em duas parcelas iguais.` : "A entrada é o valor do projeto, também em duas parcelas iguais."}${e.gestao.mensal === 0 ? "" : " A mensalidade só começa depois que o site está no ar e inclui hospedagem, suporte e cópias de segurança."}`],
  ];
  return (
    <details open={aberto} className="mt-5 border-t border-[#3a453e] pt-4 text-[0.975rem]">
      <summary className="font-semibold">Como esse valor é calculado</summary>
      <dl className="mt-3 grid gap-3">
        {itens.map(([t, d]) => (
          <div key={t}>
            <dt className="font-medium">{t}</dt>
            <dd className="text-nevoa">{d}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function PainelEstimativa({ e, tipo, detalhes, grande, compacto, explicar, titulo = "Simulação de valor", nota = "É uma simulação. O valor final vai na proposta, depois que a gente ler o seu pedido." }: Props) {
  const num = `numero font-medium tracking-[-0.035em] leading-[1.1] ${grande ? "text-[clamp(1.75rem,2.6vw,2.5rem)]" : compacto ? "text-xl" : "text-2xl"}`;
  return (
    <div>
      <h2 className={grande ? "t3" : "text-lg"}>{titulo}</h2>
      {!e ? (
        <p className="mt-3 text-nevoa">{tipo && tipo !== "outro" ? "O valor deste tipo de projeto vai na proposta." : "Escolha o tipo de projeto para ver o valor."}</p>
      ) : (
        <>
          <Formato nome="Site entregue, valor do projeto" v={e.entrega} aberta={e.aberta} mensal={0} num={num} compacto={compacto} />
          <Formato nome="Site cuidado, entrada" v={e.gestao} aberta={e.aberta} mensal={e.gestao.mensal} num={num} compacto={compacto} />
          {detalhes && (
            <div className="mt-7 border-t border-[#3a453e] pt-5 text-[1rem]">
              <h3 className="font-semibold tracking-normal">O que entrou na conta</h3>
              <dl className="mt-3 grid gap-2">
                {e.itens.map((i) => (
                  <div key={i.l} className="flex justify-between gap-5">
                    <dt>{i.l}</dt>
                    <dd className="shrink-0 text-right text-nevoa">
                      {i.valor ? reais(i.valor) : i.mensal ? "" : "Incluído"}
                      {i.mensal > 0 && <span className="block">+ {reais(i.mensal)}/mês</span>}
                    </dd>
                  </div>
                ))}
              </dl>
              {e.itens.some((i) => i.mensal > 0) && <p className="mt-3 text-[0.95rem] text-nevoa">O valor por mês só vale no site cuidado.</p>}
            </div>
          )}
          {!compacto && e.analise.length > 0 && (
            <p className="mt-5 text-[1rem]">
              <span className="text-nevoa">Fora da conta, com valor na proposta: </span>
              {e.analise.join(", ")}.
            </p>
          )}
          <Explicacao e={e} aberto={explicar} />
          {!compacto && <p className="mt-5 text-[0.975rem] text-nevoa">{nota}</p>}
        </>
      )}
    </div>
  );
}
