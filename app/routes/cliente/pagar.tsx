// Como pagar uma cobrança: QR code do Pix, copia e cola ou o link que a agência informou.
import { data as resposta, Form, Link, useNavigation } from "react-router";
import { renderSVG } from "uqr";
import type { Route } from "./+types/pagar";
import { Copiar } from "~/components/Contratacao";
import { exigirCliente } from "~/lib/cliente.server";
import { cobrancaDoCliente, informarPagamento, lerContratacao } from "~/lib/contratacao.server";
import { avisarAgencia } from "~/lib/email.server";
import { avisoAtraso, codigoPix, dataCurta, HORAS_VOLTA, hoje, limiteMensalidade, maisDias, DIAS_TOLERANCIA, situacaoCobranca } from "~/lib/financeiro";
import { reais } from "~/lib/precos";

async function minha(request: Request, id: string) {
  const cliente = await exigirCliente(request);
  const c = await cobrancaDoCliente(Number(id) || 0, cliente.id);
  if (!c) throw resposta(null, { status: 404 });
  return c;
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const c = await minha(request, params.id);
  const a = await lerContratacao();
  if (c.status !== "aberta" || !a.pixChave) return { c, pix: null, hoje: hoje() };
  const codigo = codigoPix({ chave: a.pixChave, nome: a.pixNome, cidade: a.pixCidade, valor: c.valor + c.multa, id: `${c.protocolo}C${c.id}` });
  // O desenho é feito no servidor: só o SVG vai para a página.
  return { c, pix: { codigo, qr: renderSVG(codigo, { border: 2 }), nome: a.pixNome }, hoje: hoje() };
}

export async function action({ request, params }: Route.ActionArgs) {
  const c = await minha(request, params.id);
  if (await informarPagamento(c.id)) void avisarAgencia(`Pagamento informado: ${c.protocolo}`, `${c.empresa} avisou que pagou "${c.descricao}", ${reais(c.valor + c.multa)}. Confira na conta antes de confirmar.`, "/admin/financeiro");
  return null;
}

export default function Pagar({ loaderData }: Route.ComponentProps) {
  const { c, pix, hoje } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const aberta = c.status === "aberta";
  const limite = limiteMensalidade(c, hoje);
  const saiu = c.tipo === "mensalidade" && hoje > maisDias(c.vencimento, DIAS_TOLERANCIA);
  return (
    <div className="caixa py-12">
      <Link to="/cliente/financeiro" className="ligacao">
        Todas as cobranças
      </Link>
      <h1 className="t2 mt-6">{reais(c.valor + c.multa)}</h1>
      <p className="lide mt-4 break-words">
        {c.descricao}, {c.empresa}
      </p>
      {c.multa > 0 && (
        <p className="mt-1 text-cinza">
          Mensalidade de {reais(c.valor)} e multa de {reais(c.multa)} pelo atraso.
        </p>
      )}
      <p className={`mt-1 ${situacaoCobranca(c, hoje).alerta ? "font-semibold text-erro" : "text-cinza"}`}>
        {aberta ? `Vence em ${dataCurta(c.vencimento)}. ` : ""}
        {situacaoCobranca(c, hoje).l === "A vencer" ? "" : `${situacaoCobranca(c, hoje).l}.`}
      </p>

      {limite && (
        <p className="mt-8 max-w-[40rem] border-2 border-erro p-6">
          {limite.passou ? (
            <>
              <strong>O prazo para pagar terminou em {dataCurta(limite.limite)}</strong> e o site pode sair do ar. Se ele já saiu, volta em até {HORAS_VOLTA} horas depois do pagamento. Pague e toque em "Já paguei" para a gente conferir.
            </>
          ) : (
            <>
              <strong>Pague até {dataCurta(limite.limite)}</strong> para o site não sair do ar.
            </>
          )}
        </p>
      )}
      {!limite && avisoAtraso(c, hoje) && <p className="mt-8 max-w-[40rem] border-2 border-erro p-6 font-semibold">{avisoAtraso(c, hoje)}</p>}
      {aberta && c.informadoEm && (
        <p className="mt-8 max-w-[40rem] bg-verde p-6">
          <strong>Você avisou que pagou.</strong> Estamos conferindo, e a situação do pedido muda assim que confirmarmos. Se ainda não pagou, os dados continuam abaixo.
          {saiu && ` Se o site saiu do ar, ele volta em até ${HORAS_VOLTA} horas depois do pagamento.`}
        </p>
      )}
      {aberta && !pix && !c.link && <p className="mt-8 max-w-[40rem] bg-menta p-6">Estamos preparando os dados de pagamento. Avisamos nos recados do pedido, e você não precisa fazer nada agora.</p>}

      {c.link && aberta && (
        <p className="mt-10">
          <a href={c.link} target="_blank" rel="noreferrer" className="btn btn-preto ml-1">
            Abrir a página de pagamento
          </a>
        </p>
      )}
      {pix && (
        <section className="mt-10 grid max-w-[56rem] gap-10 md:grid-cols-[18rem_1fr] md:items-start">
          <div role="img" aria-label="QR code do Pix" className="w-full max-w-72 border-2 border-preto [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: pix.qr }} />
          <div className="grid gap-6">
            <h2 className="t3">{c.link ? "Ou pague com Pix" : "Pague com Pix"}</h2>
            <p>
              Abra o aplicativo do seu banco e leia o QR code, ou copie o código e cole na opção Pix copia e cola. O valor já vem preenchido. Antes de confirmar, veja se o nome de quem recebe é <strong>{pix.nome}</strong>.
            </p>
            <Copiar rotulo="Pix copia e cola" texto={pix.codigo} botao="Copiar código" />
          </div>
        </section>
      )}
      {aberta && !c.informadoEm && (pix || c.link) && (
        <Form method="post" className="mt-12 grid max-w-[40rem] gap-4 border-t-2 border-preto pt-6">
          <p>Já fez o pagamento? Avise para a gente conferir.</p>
          <button className="btn ml-1 justify-self-start" disabled={ocupado}>
            Já paguei
          </button>
        </Form>
      )}
    </div>
  );
}
