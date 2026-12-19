# Comentários em cima do protótipo

O cliente abre o protótipo dentro da área dele, toca em um ponto e escreve. Feito em 2026-12-19, escolha do dono em [ideias.md](ideias.md).

## Como funciona

1. A agência envia o endereço do protótipo no pedido. A situação vira "Aguardando seu feedback".
2. O cliente abre **Abrir e comentar** (`/cliente/pedido/:protocolo/revisar`), navega e marca os pontos. Antes de enviar, pode apagar.
3. **Enviar ajustes** muda o pedido para "Em ajustes" e grava a lista no histórico.
4. A equipe abre os mesmos pontos em `/admin/briefing/:id/revisar` e marca cada um como feito. O cliente vê o que já foi feito.

O caminho antigo continua: "Pedir ajustes por texto" e "Aprovar" ficam na tela do pedido.

## O que o protótipo precisa

A linha do `revisar.js` e a permissão para abrir dentro do painel. Passo a passo em [../modelos/README.md](../modelos/README.md).
Sem isso, a tela avisa em 12 segundos e manda o cliente usar o texto.

## Por dentro

- `public/revisar.js` roda no protótipo e conversa com `app/components/Revisao.tsx` por `postMessage`. Os dois lados conferem a origem.
  Fora de um quadro da agência, ele não faz nada.
- Cada ponto guarda a página, o elemento (caminho no HTML), a posição dentro dele e a largura da tela. Se o elemento sumir na versão nova,
  o número some da página, mas o comentário continua na lista.
- Tudo o que vem do protótipo é conferido no servidor (`marcar`, em `app/lib/marcacoes.server.ts`). Até 100 comentários por pedido.
- O mesmo elemento com muitos níveis pode passar de 600 caracteres de caminho. Nesse caso o número não aparece na página; o comentário fica na lista.
