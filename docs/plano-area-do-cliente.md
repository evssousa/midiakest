# Plano: tudo dentro do site

Pedido do dono em 2026-12-18. **Status: etapa 1 feita em 2026-12-18; etapa 2 feita em 2026-12-18; etapa 3 feita em 2026-12-18 (Pix com baixa manual); etapa 4 feita em 2026-12-18; IA ligada em 2026-12-19.**

Objetivo: o cliente simula o preço, faz o briefing, aprova a proposta, assina, paga, vê o protótipo e pede ajuda sem sair
do site. A agência recebe o pedido já filtrado e só entra quando precisa de uma pessoa.

## O caminho do cliente

1. **Simula** em `/simular` (ou dentro do briefing): tipo de site + o que quer nele → faixa de preço na hora.
2. **Envia o briefing** e cria a conta no último passo (e-mail já preenchido + senha). Antes de enviar, vê a estimativa.
3. **Acompanha** em `/cliente`: cada pedido mostra a situação, o que já passou e **o que depende dele agora**.
4. **Aprova a proposta** (valor final confirmado pela agência), lê e assina o termo de trabalho, paga a 1ª parcela.
5. **Vê o protótipo** por link e responde "aprovar" ou "pedir ajustes".
6. **Paga a 2ª parcela**, o site vai ao ar ou é entregue. No site cuidado, começam as mensalidades.
7. **Pede ajuda** ao assistente; se não resolver, vira chamado para a agência.

## Situações do pedido

| Situação | Quem age | Muda quando |
|---|---|---|
| Recebido | Agência | o briefing chega |
| Em análise | Agência | a agência abre o pedido |
| Proposta enviada | Cliente | a agência confirma valor e prazo |
| Aguardando assinatura | Cliente | a proposta é aceita |
| Aguardando 1ª parcela | Cliente | o termo é assinado |
| Em desenvolvimento | Agência | o pagamento é confirmado |
| Aguardando seu feedback | Cliente | o protótipo é enviado |
| Em ajustes | Agência | o cliente pede mudanças |
| Aguardando 2ª parcela | Cliente | o protótipo é aprovado |
| Preparando a entrega | Agência | a 2ª parcela é confirmada |
| Concluído (no ar ou entregue) | - | a agência publica ou entrega |
| Pausado / Cancelado | - | a agência marca, com motivo |

Toda mudança fica no histórico com data e autor. A mensalidade (em dia, vence em breve, atrasada) é separada da situação do
pedido. Com 5 dias corridos de atraso na mensalidade, o site sai do ar; quem tira é a agência, à mão. Multa de 2%, e o site volta em até 24 horas depois do pagamento.

## Calculadora

- **Conta fixa, não IA.** A mesma escolha dá sempre o mesmo valor, e a IA não pode prometer um preço errado.
- Valor = base do tipo de site + recursos marcados + quantidade de páginas ou produtos. Cada recurso tem valor único e,
  se for o caso, acréscimo na mensalidade.
- Mostra uma **faixa** ("de X a Y") e o que entrou na conta. Deixa escrito que o valor final vem na proposta.
- Sistema complexo (muitos recursos, integração, regra própria) não ganha faixa inventada: mostra "a partir de" e vai para análise.
- Os preços ficam numa tela do `/admin`, editáveis sem programar. **Sem preços cadastrados, a simulação não aparece no site.**
- A estimativa é gravada no pedido, para a agência saber o que o cliente viu mesmo se a tabela mudar.

## Briefing pronto para a IA

No `/admin`, cada pedido ganha o relatório (já existe) e o botão **Copiar prompt**, montado por código a partir das respostas:
papel e objetivo, negócio e público, páginas e recursos, marca e material, referências, formato de contratação, o que falta
perguntar ao cliente, regras técnicas da agência e o que entregar primeiro.

- Sem nome, e-mail, telefone ou valores: a IA não precisa disso.
- O texto do cliente entra marcado como informação dele, para não ser lido como ordem pela IA.

## Painel do cliente (`/cliente`)

| Tela | O que tem |
|---|---|
| Início | Pedidos e sites, com o próximo passo em destaque |
| Pedido | Linha do tempo, proposta, termo de trabalho, protótipo, recados |
| Financeiro | Parcelas e mensalidades: pagas, a vencer, atrasadas; botão de pagar |
| Ajuda | Assistente e chamados |
| Conta | Dados, senha, sair |

Os planos continuam públicos em `/planos`, com a explicação completa; o painel aponta para lá.

## Painel da agência (`/admin`, ampliado)

Pedidos por situação, o que está esperando por você, proposta, link do protótipo, recados, chamados, financeiro e preços.

## Atendimento

- O assistente responde com base num texto de ajuda nosso (planos, prazos, domínio, pagamento, o que está incluso). Sem
  resposta nesse texto, diz que não sabe e oferece abrir chamado. Não dá desconto, não promete prazo, não muda pedido.
- O botão **Falar com uma pessoa** está sempre visível, sem precisar discutir com o robô. A conversa vai junto no chamado.
- A pessoa responde pelo painel; o cliente recebe aviso por e-mail. O WhatsApp sai do site quando isto estiver no ar.
- IA com limite de mensagens por pessoa. Se ela cair ou acabar a cota, sobra a busca nas perguntas prontas e o chamado.

## Pagamento e contrato

- Usar um provedor (Asaas ou Mercado Pago) com Pix, boleto, cartão e cobrança mensal. Número de cartão nunca passa pelo nosso servidor.
- A situação só muda com a confirmação do provedor, conferida no servidor, nunca pela volta do cliente à página.
- Contrato preenchido com os dados do pedido. O aceite guarda versão exata do texto, data e hora, IP e conta; o cliente baixa uma cópia.
- O texto do contrato precisa de revisão de um advogado antes de valer, inclusive a validade do aceite eletrônico e a
  desistência em contratação pela internet.

## Etapas

Cada etapa é publicada e testada sozinha.

| Etapa | Entrega | Depende do dono |
|---|---|---|
| 1. Pedido mais completo | Recursos detalhados no briefing, calculadora, tela de preços, prompt pronto | Preços (só para a simulação aparecer) |
| 2. Área do cliente | Conta, acompanhamento, protótipo com aprovação, recados, chamados, novo `/admin` | E-mail que envie avisos e recuperação de senha |
| 3. Contratar e pagar | Proposta, contrato, parcelas, mensalidades, financeiro | Conta no provedor, contrato revisado |
| 4. Assistente | Conversa com IA, passagem para chamado, retirada do WhatsApp | Aprovar o texto de ajuda |

A etapa 4 fica por último porque, sem chamados (etapa 2), o assistente não teria para quem passar o problema.

## Parte técnica

- Etapas 1 e 2: `configuracoes`, `clientes`, `pedido_eventos`, `chamados`, `mensagens` (recados e chamados), `links_acesso`. O
  pedido é o próprio briefing (`cliente_id`, `status`, `prototipo_url`). Etapa 3: `propostas`, `contratos`, `cobrancas`, `assinaturas`. Com o provedor, entra `avisos_pagamento`.
- Briefings atuais continuam valendo; a conta é ligada ao briefing só por link de uso único, nunca por e-mail igual.
- Toda consulta do `/cliente` filtra pelo dono da sessão; teste automático tenta abrir pedido de outra pessoa.
- Senha com `scrypt`, limite de tentativas, sessão em cookie `HttpOnly`. Login do cliente separado do login da agência.
- Avisos de pagamento repetidos não podem dar baixa duas vezes (chave única por evento).
- Dinheiro em centavos (inteiro).
- Rever `/privacidade` e `/termos` em cada etapa (conta, pagamento, IA). Não enviar dados pessoais à IA.

## Decisões que faltam

Já decidido: caminho aprovado e preço simulado visível para todos (2026-12-18).

Parcelas 50% e 50%, com a entrada do site cuidado também dividida (2026-12-18).

1. Provedor de pagamento (confirmação automática, boleto e cartão), e se a conta será em CPF ou CNPJ.

Decidido em 2026-12-18: IA do assistente com cota grátis (Gemini).
