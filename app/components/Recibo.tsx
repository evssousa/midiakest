// O recibo pronto para imprimir ou salvar em PDF. Usado na área do cliente e no painel.
import { Link } from "react-router";
import { data } from "~/lib/datas";
import { documentoLegivel } from "~/lib/financeiro";
import { reais } from "~/lib/precos";
import { textoRecibo, type DadosRecibo } from "~/lib/recibo";

export function Recibo({ r, voltar, rotuloVoltar, agencia }: { r: DadosRecibo | "sem-agencia"; voltar: string; rotuloVoltar: string; agencia?: boolean }) {
  return (
    <div className="caixa py-12">
      <Link to={voltar} className="ligacao print:hidden">
        {rotuloVoltar}
      </Link>
      {r === "sem-agencia" ? (
        <p className="lide mt-8 max-w-[40rem]">
          {agencia ? (
            <>
              Para o recibo sair, preencha o seu nome e CPF em{" "}
              <Link to="/admin/ajustes" className="ligacao">
                Ajustes
              </Link>
              . O cliente vê o mesmo aviso até lá.
            </>
          ) : (
            "O recibo ainda não está disponível. Ele sai assim que a agência completar os dados dela. Se precisar dele agora, peça nos recados do pedido."
          )}
        </p>
      ) : (
        <>
          <article className="recibo mt-8 max-w-[46rem] border-2 border-preto p-8 sm:p-12 print:border-0 print:p-0">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b-2 border-preto pb-5">
              <h1 className="t2">Recibo</h1>
              <p className="text-right">
                <span className="block text-cinza">Nº {r.numero}</span>
                <span className="numero text-2xl font-semibold">{reais(r.valor)}</span>
              </p>
            </div>
            <p className="mt-8 text-lg leading-relaxed">{textoRecibo(r, data(r.pagoEm))}</p>
            <p className="mt-8">Emitido em {data(new Date().toISOString())}.</p>
            <div className="mt-14 border-t border-preto pt-3">
              <p className="font-semibold">{r.agencia.nome}</p>
              <p>{documentoLegivel(r.agencia.documento)}</p>
              {r.agencia.endereco && <p className="text-cinza">{r.agencia.endereco}</p>}
            </div>
            <p className="mt-8 text-[0.9rem] text-cinza">Recibo de prestação de serviço por pessoa física. Não substitui nota fiscal.</p>
          </article>
          <button type="button" className="btn mt-8 ml-1 print:hidden" onClick={() => window.print()}>
            Imprimir ou salvar em PDF
          </button>
        </>
      )}
    </div>
  );
}
