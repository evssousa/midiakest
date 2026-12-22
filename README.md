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

## Tecnologia

React Router 8 (SSR) · Express · MariaDB · Tailwind CSS 4 · TypeScript · Docker (Coolify)

Testes com o `node:test` (`npm test`); os que usam banco só rodam num banco terminado em `_teste`.
Documentação e decisões em [docs/](docs/README.md).

## Rodar localmente

```bash
npm install
cp .env.example .env   # preencha o banco e o acesso ao painel
npm run dev
```

Sem banco, só as páginas públicas abrem.
