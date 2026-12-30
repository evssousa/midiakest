# Revisão do painel da agência (29/12/2026)

Caminho percorrido como quem atende pela primeira vez, em cópia local com MariaDB e dados inventados, em 390 e 1366 px: pedido novo, link de
acesso, proposta, pagamento, prévia, pedido de ajuda, conta do cliente, site no ar e fora do ar, equipe, preços e ajustes. Nenhum erro de
página. Nada sobrando de lado em 320, 768, 1024 e 1920 px. Não testado aqui: gerar arte em Redes, envio de e-mail, Mercado Pago e o painel
visto por alguém com acesso limitado (os testes automáticos cobrem os acessos).

## Corrigido

- **Avisos fora da vista:** depois de quase todo botão a página pulava para o topo, e "Link criado" ou "Escreva o prazo" ficava até 5.000 px abaixo.
  Agora a tela fica onde está e, se o aviso nascer fora dela, vai até ele. Vale também para a área do cliente (`Aviso`, em `Painel.tsx`).
- **Pagamento confirmado sem resposta:** a cobrança sumia da lista e nada dizia que deu certo. Agora aparece "Pagamento confirmado" embaixo.
- Em Ajustes e Preços, um erro leva direto ao campo errado.
- Links para enviar ao cliente (acesso, senha nova, conversa) têm botão de copiar.
- O menu mostra onde a pessoa está também dentro de um pedido, das respostas prontas, dos depoimentos e dos extras.
- O convite de avisos aparece só na tela inicial, não em todas.
- Links de voltar e "ver mais" com área de toque maior; "o link ao lado", que no celular ficava embaixo, diz o lugar certo.

## Seis mudanças aprovadas pelo dono e feitas em 29/12/2026

Onde ficam: menu em `components/MenuAgencia.tsx`; o próximo passo de cada pedido em `lib/passo.ts`; a lista do Início em `lib/fila.server.ts`;
mensagens do WhatsApp em `lib/zap.ts`; telas em partes em `components/Abas.tsx`; janela de perguntas e aviso de texto não salvo em `components/Pergunta.tsx`.

1. **Menu:** no celular ele ocupa 4 linhas (um terço da tela). Passa a ser uma barra embaixo com Início, Pedidos, Dinheiro e Mais, igual ao painel do
   cliente. No computador, três grupos: dia a dia, clientes e sites, configurações.
2. **Pedido, uma coisa por vez:** hoje são mais de 8 telas de celular, e o próximo passo está perdido no meio. No topo fica só o que fazer agora, com um
   botão grande ("Preparar proposta", "Enviar a prévia", "Conferir a entrega"). Recados, respostas do cliente, arquivos do projeto, histórico e
   anotações viram botões que abrem a própria tela. Mudar a situação à mão fica guardado para exceções.
3. **Início que junta tudo:** uma lista só com o que espera pela agência: pedidos, pagamentos para conferir, pedidos de ajuda, atrasos e sites com
   problema. Hoje é preciso abrir quatro telas para saber.
4. **WhatsApp com a mensagem pronta:** link de acesso, proposta enviada, prévia pronta, cobrança e atraso. Com o e-mail desligado, o cliente que não ligou
   os avisos hoje só descobre a novidade se entrar na área dele.
5. **Telas longas em partes:** Preços tem 13 telas de celular; Contratação, Sites, Ajustes e Assistente têm de 3 a 7. Cada assunto na sua parte, e os
   formulários de criar atrás de um botão. Em Assistente, cada pergunta sem resposta ganha o botão "Responder".
6. **Perguntas e palavras:** confirmações em janela do próprio site no lugar da caixa do navegador, aviso antes de sair com texto sem salvar, e as mesmas
   palavras da área do cliente (prévia, pedido de ajuda, pagamentos).
