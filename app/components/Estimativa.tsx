// O orçamento: o formato escolhido (ou os dois, para quem ainda não decidiu), como é pago e o que entrou na conta.
import { faixa, mensalidade, reais, type Estimativa } from "~/lib/precos";

interface Props {
  e: Estimativa | null | undefined;
  tipo?: unknown;
  /** "entrega" ou "gestao" mostra só esse formato. Qualquer outro valor mostra os dois. */
  plano?: unknown;
  detalhes?: boolean;
  grande?: boolean;
  /** Já abre a explicação da conta. */
  explicar?: boolean;
  titulo?: string;
  nota?: string;
}

type Faixa = { de: number; ate: number };
/** Cada uma das duas parcelas iguais, com a mesma faixa do total. */
const metade = (v: Faixa): Faixa => ({ de: Math.ceil(v.de / 2), ate: Math.ceil(v.ate / 2) });

function Formato({ nome, v, aberta, mensal, num }: { nome: string; v: Faixa; aberta: boolean; mensal: number | null; num: string }) {
  const parcela = faixa(metade(v), aberta);
  const linhas = [
    ...(v.ate ? [["1ª parcela, para começar", parcela], ["2ª parcela, quando você aprova a prévia", parcela]] : []),
    ["Depois que o site está no ar", mensalidade(mensal)],
  ];
  return (
    <div className="mt-6">
      <p className="text-nevoa">{nome}</p>
      <p key={`${v.de}${v.ate}${aberta}`} className={num}>
        {v.ate ? faixa(v, aberta) : "Sem entrada"}
        {mensal !== null && mensal > 0 && <span className="block text-[0.7em] text-verde">+ {mensalidade(mensal)}</span>}
      </p>
      <dl className="mt-3 grid gap-1.5 text-[1rem]">
        {linhas.map(([t, d]) => (
          <div key={t} className="flex flex-wrap justify-between gap-x-5">
            <dt className="text-nevoa">{t}</dt>
            <dd className="font-medium">{d}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Explicacao({ e, aberto, so }: { e: Estimativa; aberto?: boolean; so?: string }) {
  const pct = e.entrega.de ? Math.round((e.gestao.de / e.entrega.de) * 100) : 100;
  const itens = [
    ["O valor", `Somamos o tipo de projeto e o que você marcou. ${e.aberta ? "“A partir de” aparece quando uma parte do projeto precisa de análise: ela recebe o valor na proposta." : e.entrega.ate > e.entrega.de ? "O primeiro valor é essa soma. O segundo deixa uma folga para detalhes que só aparecem na conversa." : ""}`],
    ["Site entregue", "Você paga o projeto em duas parcelas iguais: uma para começar e outra quando aprova a prévia do site. Recebe os arquivos, cuida da hospedagem e não tem mensalidade."],
    ["Site cuidado", `${!e.gestao.ate ? "Não tem entrada." : pct < 100 ? `A entrada é ${pct}% do valor do projeto, também em duas parcelas iguais.` : "A entrada é o valor do projeto, também em duas parcelas iguais."}${e.gestao.mensal === 0 ? "" : " A mensalidade só começa depois que o site está no ar e inclui hospedagem, suporte e cópias de segurança."}`],
  ];
  const mostra = itens.filter(([t]) => t === "O valor" || !so || t === (so === "entrega" ? "Site entregue" : "Site cuidado"));
  return (
    <details open={aberto} className="mt-5 border-t border-[#3a453e] pt-4 text-[0.975rem]">
      <summary className="py-2 font-semibold">Como esse valor é calculado</summary>
      <dl className="mt-3 grid gap-3">
        {mostra.map(([t, d]) => (
          <div key={t}>
            <dt className="font-medium">{t}</dt>
            <dd className="text-nevoa">{d}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function PainelEstimativa({ e, tipo, plano, detalhes, grande, explicar, titulo = "Orçamento", nota = "Esta é a soma do que você marcou. A proposta só sai com outro valor se o pedido mudar na conversa, por exemplo com um recurso a mais, e explica o que mudou. Nada é cobrado antes de você aceitar." }: Props) {
  const num = `numero font-medium tracking-[-0.035em] leading-[1.1] ${grande ? "text-[clamp(1.75rem,2.6vw,2.5rem)]" : "text-2xl"}`;
  const so = plano === "entrega" || plano === "gestao" ? plano : undefined;
  return (
    <div>
      <h2 className={grande ? "t3" : "text-lg"}>{titulo}</h2>
      {!e ? (
        <p className="mt-3 text-nevoa">{tipo ? "O valor deste projeto vai na proposta, depois que a gente ler o seu pedido." : "Escolha o tipo de projeto para ver o valor."}</p>
      ) : (
        <>
          {so !== "gestao" && <Formato nome="Site entregue, valor total" v={e.entrega} aberta={e.aberta} mensal={0} num={num} />}
          {so !== "entrega" && <Formato nome="Site cuidado, total da entrada" v={e.gestao} aberta={e.aberta} mensal={e.gestao.mensal} num={num} />}
          {detalhes && (
            <div className="mt-7 border-t border-[#3a453e] pt-5 text-[1rem]">
              <h3 className="font-semibold tracking-normal">O que entrou na conta</h3>
              <dl className="mt-3 grid gap-2">
                {e.itens.map((i) => (
                  <div key={i.l} className="flex justify-between gap-5">
                    <dt>{i.l}</dt>
                    <dd className="shrink-0 text-right text-nevoa">
                      {i.valor ? reais(i.valor) : i.mensal && so !== "entrega" ? "" : "Incluído"}
                      {i.mensal > 0 && so !== "entrega" && <span className="block">+ {reais(i.mensal)}/mês</span>}
                    </dd>
                  </div>
                ))}
                {so === "gestao" && e.gestao.de !== e.entrega.de && (
                  <>
                    <div className="flex justify-between gap-5 border-t border-[#3a453e] pt-2">
                      <dt>Soma do projeto</dt>
                      <dd className="text-nevoa">{reais(e.entrega.de)}</dd>
                    </div>
                    <div className="flex justify-between gap-5 font-semibold">
                      <dt>Você paga de entrada no site cuidado</dt>
                      <dd>{reais(e.gestao.de)}</dd>
                    </div>
                  </>
                )}
              </dl>
              {!so && e.itens.some((i) => i.mensal > 0) && <p className="mt-3 text-[0.95rem] text-nevoa">O valor por mês só vale no site cuidado.</p>}
            </div>
          )}
          {e.analise.length > 0 && (
            <p className="mt-5 text-[1rem]">
              <span className="text-nevoa">Fora da conta, com valor na proposta: </span>
              {e.analise.join(", ")}.
            </p>
          )}
          <Explicacao e={e} aberto={explicar} so={so} />
          <p className="mt-5 text-[0.975rem] text-nevoa">{nota}</p>
        </>
      )}
    </div>
  );
}
