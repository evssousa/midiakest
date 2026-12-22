<div align="center">

<img src="public/logo-512.png" width="96" alt="Logo da Mídia Kest" />

# Mídia Kest

**Site e sistema de gestão de uma agência de sites e sistemas web.**

Do primeiro contato ao site no ar: o cliente preenche o briefing, vê o orçamento na hora, recebe a
proposta, assina o termo, paga, aprova o protótipo e acompanha tudo pela própria área. A agência
cuida de cada pedido por um painel.

</div>

> [!IMPORTANT]
> **Todos os direitos reservados.**
> O código está público apenas para leitura. Não é um projeto open source:
> não é permitido copiar, redistribuir, publicar outra versão do site nem reaproveitar o código, o
> visual ou os textos, no todo ou em parte. Veja [LICENSE](LICENSE).

![Mídia Kest](public/og.png)

## O que é

A Mídia Kest é uma agência que desenvolve landing pages, sites institucionais, lojas virtuais,
blogs e sistemas web. Este repositório é o site da agência e todo o sistema por trás dela.

O projeto foi feito de ponta a ponta por mim: produto, design, frontend, backend, banco de dados,
pagamentos, textos e deploy.

## A proposta

Uma agência pequena perde tempo com o que não é desenvolver: responder dúvidas, montar orçamento,
mandar proposta, cobrar, lembrar vencimento, tirar do ar quem não pagou. Aqui **tudo isso é
automático**, e a agência só desenvolve e muda a situação do pedido. Para o cliente, tudo acontece num
lugar só, sem WhatsApp: ele vê o preço antes de enviar, sabe em que etapa o projeto está, aprova o
protótipo, paga e baixa o recibo.

### Destaques

- **Briefing em etapas com orçamento** — as respostas ficam salvas no navegador; no fim, o valor
  é calculado no servidor com a tabela da agência, e o cliente pode alterar o pedido e recalcular
  antes de enviar. A tabela de preços nunca vai para o navegador.
- **Área do cliente** — proposta, termo de trabalho com assinatura eletrônica registrada (texto,
  data, IP e navegador), protótipo com comentários marcados na própria tela, recados, chamados,
  cobranças com Pix (QR code gerado no servidor) e recibo de cada pagamento.
- **Painel da agência** — pedidos, propostas, financeiro, mensalidades automáticas, chamados,
  tabela de preços, indicações e uma equipe com acessos por função.
- **Sites ligados ao painel** — os sites no formato "cuidado" consultam a situação da mensalidade e
  saem do ar sozinhos depois do prazo de tolerância, voltando quando o pagamento é confirmado.
- **Assistente** — respostas prontas e, quando há chave, IA (Gemini) que só responde com o texto de
  ajuda da agência e passa para uma pessoa quando não sabe.
- **Regras do consumidor no código** — desistência em 7 dias, multa limitada a 2% e garantia,
  iguais no termo, nas dúvidas e no assistente.

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React 19, React Router 8 (modo framework, SSR), Tailwind CSS 4, TypeScript |
| Servidor | Node.js, Express 5 |
| Banco | MariaDB (`mysql2`), migrations SQL versionadas e aplicadas no início do app |
| Pagamentos | Mercado Pago (Checkout Pro) e Pix com QR code gerado no servidor |
| IA | Google Gemini, só para o assistente |
| Hospedagem | VPS própria com Coolify (Docker), deploy automático a cada push |

## Decisões técnicas

O registro completo está em [`docs/decisoes.md`](docs/decisoes.md). Alguns exemplos:

- **O navegador nunca decide o preço.** O orçamento é calculado no servidor, e o valor gravado no
  pedido é refeito no envio; a tabela de preços não chega ao navegador do cliente.
- **Pagamento só conta depois de conferido.** O aviso do Mercado Pago sozinho não dá baixa: o servidor
  consulta o pagamento na API e só então muda a situação do pedido.
- **O site do cliente pergunta, o painel responde.** Cada site cuidado consulta o painel a cada minuto
  com uma chave própria; se o painel cair, nada sai do ar. Nenhum site guarda uma chave que mande nos
  outros.
- **Assinatura com prova.** O termo assinado guarda o texto exato (com o resumo criptográfico), a data,
  a conta, o IP e o navegador, e não muda mais depois de assinado.

## Documentação

A pasta [`docs/`](docs/README.md) tem o status do projeto e os detalhes de cada parte:
[ecossistema e pagamentos](docs/ecossistema.md) · [equipe e acessos](docs/equipe.md) ·
[design](docs/design.md) · [deploy](docs/deploy-vps.md) · [decisões](docs/decisoes.md)

## Licença

© 2026 Mídia Kest. **Todos os direitos reservados.** Este repositório é público só para leitura.
Nenhuma licença de uso, cópia, modificação ou distribuição é concedida. Detalhes em [LICENSE](LICENSE).
