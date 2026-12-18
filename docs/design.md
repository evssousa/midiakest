# Design

**Ideia:** a primeira tela já é o começo do pedido. A pessoa escolhe o tipo, digita o nome da empresa e vê uma amostra
se montar; o botão leva essas respostas para o briefing.

## Harmonia de cores
Cada faixa da página tem uma cor dominante (branco, preto ou verde). As outras duas entram só em formas com o corte da logo.

| Cor | Valor | Uso |
|---|---|---|
| Verde | `#62ce71` | O da logo. Fundos e botões, sempre com texto **preto** (branco não tem contraste) |
| Preto | `#0a0d0b` | Cabeçalho, primeira tela, fecho, texto |
| Branco | `#ffffff` | Fundo de leitura |
| Verde-escuro | `#14682e` | Texto verde sobre branco |
| Menta | `#e8f7ea` | Faixa do portfólio e apoio |

## Logo
Dois polígonos medidos na arte original (`app/components/ui.tsx` e `scripts/make-marca.mjs`). A borda longa tem 40,8° de
inclinação: é o ângulo da faixa verde da primeira tela. Botões usam a versão leve, 14°.
Arquivos: `public/logo-fundo-escuro.svg`, `logo-fundo-claro.svg`, `logo-perfil-1080.png` (Instagram).

## Fonte
Archivo variável, hospedada no site. Títulos largos (largura 116%, peso 800); texto na largura normal.

## Movimento
- Entrada: metades da logo se juntam, faixa verde desliza, amostra se monta.
- Amostra percorre os 5 tipos uma vez e para; qualquer ação da pessoa encerra.
- Portfólio: a tela rola ao passar o mouse (no celular, com a rolagem da página).
- Fecho: as metades da logo se encontram com a rolagem ("Você traz o negócio. A gente traz o código.").
- Tudo respeita "reduzir movimento" do sistema. Não acrescentar entrada animada em cada seção.
