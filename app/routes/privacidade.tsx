import { Topo } from "~/components/ui";
import { seo } from "~/lib/seo";
import { SITE } from "~/lib/site";

export const meta = () => seo({ title: "Política de privacidade", path: "/privacidade", description: "Quais dados o site da Mídia Kest recebe, para que servem e como pedir a exclusão." });

export default function Privacidade() {
  return (
    <>
      <Topo titulo="Política de privacidade">O que recebemos, para que usamos e como pedir a exclusão. Atualizado em 19 de dezembro de 2026.</Topo>
      <div className="caixa texto py-16">
        <h2 className="!mt-0">O que recebemos</h2>
        <ul>
          <li>
            <strong>O que você escreve no briefing:</strong> nome, telefone (se quiser informar), e-mail, dados da empresa e do projeto.
          </li>
          <li>
            <strong>Na sua conta:</strong> nome, e-mail, telefone, recados, chamados, notas de atendimento, arquivos que você anexar e comentários nos protótipos. A senha é guardada de um jeito que nem nós conseguimos ler.
          </li>
          <li>
            <strong>Se você escrever para a agência pela Ajuda:</strong> nome, e-mail e mensagens.
          </li>
          <li>
            <strong>Se você ligar os avisos:</strong> o endereço de notificação do seu aparelho, criado pelo navegador. O aviso passa pelo serviço do próprio navegador (Google, Apple, Mozilla ou Microsoft), com o texto cifrado. Ao desligar os avisos ou sair da conta, apagamos esse endereço.
          </li>
          <li>
            <strong>Se você escrever um depoimento:</strong> o texto, o nome e o negócio. Ele só aparece no site se você autorizar, e sai quando você retirar a autorização no seu pedido.
          </li>
          <li>
            <strong>Se você chegar pela indicação de um cliente:</strong> qual cliente indicou. Ele recebe um crédito se o projeto for fechado, sem ver os seus dados.
          </li>
          <li>
            <strong>Se cuidarmos do seu site:</strong> quantas páginas foram abertas por dia e se o site estava no ar, para o relatório do mês. Contamos só a quantidade, sem dados de quem visitou.
          </li>
          <li>
            <strong>Se você contratar:</strong> nome ou razão social, CPF ou CNPJ e endereço, que entram no termo de trabalho. Na assinatura, guardamos o texto assinado, a data e a hora, a conta, o endereço IP e o navegador, como prova.
          </li>
          <li>
            <strong>Nos pagamentos:</strong> o valor, o vencimento, a data e a forma de cada cobrança. O pagamento é feito no aplicativo do seu banco ou na página do Mercado Pago, que recebe o seu e-mail, o valor e a descrição da cobrança: dados de cartão e senhas de banco não passam por este site.
          </li>
          <li>
            <strong>De onde você veio:</strong> o site ou anúncio que trouxe você até aqui e a primeira página aberta. Essa informação só é enviada junto com o briefing.
          </li>
          <li>
            <strong>Dados técnicos:</strong> o endereço IP é usado por pouco tempo para barrar envios em excesso e não é gravado com o briefing.
          </li>
        </ul>

        <h2>Para que usamos</h2>
        <p>Para entender o seu pedido, preparar a proposta e o termo de trabalho, receber os pagamentos e falar com você sobre o projeto. Não vendemos nem repassamos esses dados para anunciantes.</p>
        <p>
          Podemos usar ferramentas de inteligência artificial para planejar e desenvolver o projeto. Nesse caso, elas recebem as informações sobre o negócio e o projeto que você escreveu no briefing. O seu nome, o telefone, o e-mail e o orçamento
          informados nos campos próprios ficam de fora, e também os dados do termo e dos pagamentos.
        </p>

        <h2>Assistente de ajuda</h2>
        <p>
          O assistente é um robô. Parte das respostas pode ser feita pelo Gemini, a inteligência artificial do Google, em um plano gratuito. Nesse plano, o Google pode guardar as mensagens, mostrar a revisores humanos e usar para melhorar os produtos dele.
          Por isso, enviamos só a sua pergunta, as últimas mensagens da conversa e o nosso texto de ajuda. Antes, o site tenta retirar e-mails, telefones, documentos e protocolos. Nomes e outras informações escritas no meio da frase podem passar: não escreva dados
          pessoais nem sigilosos ali. Seus pedidos, termos assinados, pagamentos e chamados não são enviados ao assistente.
        </p>
        <p>As perguntas ficam em nosso servidor por cerca de 30 dias, sem ligação com a sua conta, para melhorarmos as respostas. Se você pedir para enviar a conversa junto com uma mensagem à agência, uma cópia fica guardada com ela.</p>

        <h2>O que fica no seu navegador</h2>
        <p>O rascunho do briefing fica salvo no seu próprio navegador e é apagado quando você envia. A origem da visita, com a indicação, fica guardada só até você fechar a aba. Se você ligar os avisos, o navegador lembra dessa escolha neste aparelho. Quem entra na área do cliente recebe um cookie que mantém o acesso por até 30 dias, e só serve para isso. Ao usar o assistente, outro cookie guarda o código da conversa até você fechar o navegador. Se você escrever para a agência sem ter conta, o endereço da conversa fica salvo no navegador para você voltar a ela. Este site não usa cookies de publicidade nem de estatística.</p>

        <h2>Onde ficam e por quanto tempo</h2>
        <p>Os briefings, as contas e as conversas ficam em nosso servidor, com acesso por senha. Na agência, cada pessoa da equipe vê só o que o trabalho dela pede. Guardamos esses dados enquanto a conversa ou o projeto durar, e pelo tempo que a lei exigir depois disso. Você pode pedir a exclusão antes. Termos assinados e registros de pagamento são a exceção: guardamos pelo prazo necessário para cumprir a lei e para a defesa de direitos.</p>

        <h2>Seus direitos</h2>
        <p>
          A Lei Geral de Proteção de Dados (LGPD) garante que você peça acesso, correção ou exclusão dos seus dados. Escreva para{" "}
          <a className="ligacao" href={`mailto:${SITE.email}`}>{SITE.email}</a> com o protocolo do briefing, se tiver.
        </p>
      </div>
    </>
  );
}
