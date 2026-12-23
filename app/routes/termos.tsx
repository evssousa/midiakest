import { Link } from "~/components/Elo";
import { Topo } from "~/components/ui";
import { RODADAS } from "~/lib/briefing";
import { DIAS_TOLERANCIA, HORAS_VOLTA, MULTA } from "~/lib/financeiro";
import { seo } from "~/lib/seo";
import { FalarCom } from "~/components/FalarCom";

export const meta = () => seo({ title: "Termos de serviço", path: "/termos", description: "Como funciona a prestação de serviço da Mídia Kest: briefing, proposta, prazos, pagamento, entrega e suporte." });

export default function Termos() {
  return (
    <>
      <Topo titulo="Termos de serviço">Como trabalhamos, do briefing à entrega. Atualizado em 19 de dezembro de 2026.</Topo>
      <div className="caixa texto py-16">
        <h2 className="!mt-0">Briefing e proposta</h2>
        <p>O briefing é um pedido de orçamento. Enviar não gera cobrança nem obriga nenhuma das partes a fechar negócio.</p>
        <p>A partir dele, enviamos uma proposta com o que será feito, o valor, o prazo e a forma de pagamento. Você aceita a proposta ou pede mudanças pela área do cliente. Aceitar não gera cobrança.</p>

        <h2>Termo de trabalho</h2>
        <p>Depois do aceite, você lê o termo de trabalho, que explica como trabalhamos no seu projeto, e assina na própria área do cliente, confirmando a sua senha. Guardamos o texto assinado, a data e a hora, a conta, o endereço IP e o navegador, e a cópia fica disponível para você. Se o termo assinado disser algo diferente desta página, vale o termo assinado.</p>

        <h2>Pagamento</h2>
        <p>O valor do desenvolvimento é dividido em duas partes iguais: 50% para começar e 50% na aprovação do protótipo. O trabalho começa quando a primeira parcela é confirmada. No site cuidado, a mensalidade começa depois da publicação.</p>
        <p>Se uma das parcelas atrasar, o prazo do projeto fica pausado e volta a contar de onde parou quando o pagamento for confirmado. O site é publicado ou entregue depois da segunda parcela.</p>
        <p>Se a mensalidade atrasar, há uma multa única de {MULTA}% sobre o valor dela, e você tem até {DIAS_TOLERANCIA} dias corridos, contados do vencimento, para pagar. Sem o pagamento nesse prazo, o site sai do ar. Depois do pagamento, ele volta em até {HORAS_VOLTA} horas.</p>

        <h2>Formatos de contratação</h2>
        <ul>
          <li>
            <strong>Site entregue:</strong> valor único pelo projeto, em duas parcelas. Você recebe os arquivos do site e cuida da hospedagem. Suporte depois da entrega é contratado à parte.
          </li>
          <li>
            <strong>Site cuidado:</strong> entrada pelo desenvolvimento, em duas parcelas, e mensalidade. O site fica no nosso servidor, com suporte. Para levar o site para outra hospedagem, você paga só a diferença entre o valor dele como site entregue e o que já pagou de entrada e mensalidades. Esse valor, o que a mensalidade cobre e as condições para cancelar vão escritos na proposta ou no termo.
          </li>
        </ul>

        <h2>Desistência e garantia</h2>
        <ul>
          <li>Em até 7 dias da assinatura, você pode desistir sem dar motivo e recebe de volta tudo o que pagou.</li>
          <li>Depois disso, antes de o protótipo ficar pronto, devolvemos metade da primeira parcela. Depois que ele fica pronto, a primeira parcela paga o trabalho já feito, e a segunda não é cobrada se você desistir antes de aprovar.</li>
          <li>A mensalidade do site cuidado pode ser cancelada quando você quiser, sem multa. O mês já pago não é devolvido.</li>
          <li>Se nós desistirmos, ou se a entrega atrasar mais de 30 dias além do prazo por nossa causa, devolvemos tudo o que você pagou pelo desenvolvimento.</li>
          <li>Por 90 dias depois da publicação ou da entrega, corrigimos sem custo qualquer falha no que foi combinado.</li>
        </ul>

        <h2>O que precisamos de você</h2>
        <ul>
          <li>Textos, imagens, logo e informações do negócio no prazo combinado. Atraso no envio do material adia a entrega na mesma medida.</li>
          <li>Conteúdo que você tenha direito de usar. A responsabilidade por textos, fotos e marcas enviados é de quem contrata.</li>
          <li>Respostas nas etapas de aprovação. Cada etapa começa depois do aceite da anterior.</li>
        </ul>

        <h2>Mudanças no projeto</h2>
        <p>Ajustes dentro do que foi combinado fazem parte do trabalho. Pedidos novos, que não estavam na proposta, recebem um orçamento próprio antes de serem feitos.</p>
        <p>No visual exclusivo, você aprova um desenho antes da construção, com até {RODADAS} rodadas de ajuste incluídas. Cada rodada é uma lista de pedidos enviada de uma vez. Outras rodadas têm orçamento próprio.</p>

        <h2>Serviços de terceiros</h2>
        <p>Domínio, hospedagem própria, meios de pagamento, frete e bancos de imagem têm preço e regras das empresas que os oferecem. Quando o projeto precisar de algum deles, a proposta avisa.</p>

        <h2>De quem é cada parte</h2>
        <p>A sua marca, os textos, as imagens, o domínio e os dados do seu negócio são seus. O código e os sistemas que usamos em vários projetos continuam sendo da agência. Quando você recebe os arquivos do site, pode usar essa base nele sem prazo e sem pagar a mais por isso, e contratar outra pessoa para mexer no site. Só não pode vender nem repassar a base separada do site.</p>
        <p>O visual e as funções criados só para você não são copiados para outros clientes.</p>

        <h2>Portfólio</h2>
        <p>Podemos mostrar o projeto publicado em nosso portfólio e redes sociais. Se preferir que não, avise antes de aprovar a proposta.</p>

        <h2>Contato</h2>
        <p>
          Dúvidas sobre estes termos? Escreva para <FalarCom />. Veja também a{" "}
          <Link className="ligacao" to="/privacidade">política de privacidade</Link>.
        </p>
      </div>
    </>
  );
}
