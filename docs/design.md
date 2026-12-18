# Design

**Ideia:** a logo é a cena. Ela aparece em 3D entre as duas frases da marca; ao rolar, as metades se abrem e a página se
rasga no mesmo ângulo, revelando o "monte seu site": a pessoa escreve o nome da empresa, escolhe o tipo, vê uma amostra
e leva as respostas para o briefing.

## Harmonia de cores
Cada faixa da página tem uma cor dominante (branco, preto ou verde). As outras duas entram só em formas com o corte da logo.

| Cor | Valor | Uso |
|---|---|---|
| Verde | `#62ce71` | O da logo. Fundos e botões, sempre com texto **preto** (branco não tem contraste) |
| Preto | `#0a0d0b` | Abertura, portfólio, fecho, texto |
| Branco | `#ffffff` | Fundo de leitura |
| Verde-escuro | `#14682e` | Texto verde sobre branco |
| Menta | `#e8f7ea` | Faixa dos formatos e apoio |

## Logo
Dois polígonos medidos na arte original (`app/lib/marca.ts` e `scripts/make-marca.mjs`). A borda longa tem 40,8° de
inclinação: é o ângulo do rasgo da abertura. Botões usam a versão leve, 14°.
Arquivos: `public/logo-fundo-escuro.svg`, `logo-fundo-claro.svg`, `logo-perfil-1080.png` (Instagram).

## Fonte
Host Grotesk variável (licença OFL), hospedada no site. Uma família só: títulos grandes em peso 500 com letras próximas
(-0,035 a -0,042em; mais que isso as letras encostam), texto em 400, rótulos em 500 a 600.
A Archivo larga da primeira versão foi trocada a pedido do dono.

## Cenas da página inicial
| Cena | Movimento | Onde |
|---|---|---|
| Abertura | Logo 3D (three.js) segue o mouse; a rolagem separa as metades e rasga a tela | `components/Abertura.tsx`, `lib/logo3d.ts`, `.abre*` |
| Monte seu site | Percorre os 5 tipos uma vez e para; a amostra inclina com o mouse | `Cenas.tsx` `Monte` |
| Letreiro | Anda só com a rolagem | `Letreiro` |
| Serviços | A amostra de cada um segue o cursor | `Servicos` |
| Portfólio | Galeria horizontal presa (computador); deslizar com o dedo (celular) | `Galeria` |
| Passos | Cartões que se empilham | `Passos` |
| Fecho e rodapé | Metades da logo se encontram; nome gigante sobe | `Fecho`, `Rodape` |
| Troca de página | Corte inclinado (View Transitions); usar `Link` de `components/Elo.tsx` | `app.css` |

## Regras do movimento
- `lib/movimento.ts`: `useCena` grava o progresso da rolagem em `--p`; a animação em si fica no CSS. Um laço só para tudo.
- Sem JavaScript ou com "reduzir movimento": tudo parado, visível e na ordem normal (classe `js` no `<html>`).
- Sem WebGL ou com economia de dados: fica a logo em vetor. O 3D é baixado depois da página e pausa fora da tela.
- Rolagem suave (Lenis) só com mouse, e nunca no briefing nem no painel.
- Cada cena tem uma ideia só. Não acrescentar entrada animada genérica em cada bloco.
