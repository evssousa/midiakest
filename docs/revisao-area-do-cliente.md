# Revisão da área do cliente (29/12/2026)

Caminho percorrido como uma cliente leiga, em cópia local com MariaDB e dados inventados, em 390 e 1366 px: briefing, conta, proposta,
termo, Pix manual, comentários no protótipo, aprovação, 2ª parcela, entrega, ajuda, conta e recibo. Nenhum erro de página, nada sobrando de lado.
O botão do Mercado Pago não foi testado aqui: depende do teste de R$ 1.

## Corrigido

- O título diz o que o cliente faz ("Pague a 1ª parcela"), e não o que a agência espera ("Aguardando 1ª parcela"). O painel da agência mantém os nomes.
- Depois de "Já paguei", o pedido mostra "Conferindo o pagamento" em vez de continuar pedindo.
- O cartão do início dizia "a proposta está logo abaixo", e ela não estava ali.
- No celular, o nome da etapa aparece acima da barra. A etapa "Termo" virou "Contratação", porque inclui a 1ª parcela.
- Comentários no protótipo: o botão de enviar fica sempre à vista, e o pedido avisa se ficou comentário sem enviar, inclusive ao aprovar.
- Pix no celular: o código para copiar vem antes do QR code.
- Projeto concluído: no celular o endereço do site vem primeiro, e o protótipo sai da tela.
- Links de voltar e "ver mais" com área de toque maior.

## As cinco mudanças (aprovadas e feitas em 29/12/2026)

1. **Menu no celular:** uma barra embaixo, com ícone e nome (Início, Pagamentos, Ajuda, Conta), no lugar das duas linhas no topo. "Ver o site" e "Sair" vão para Conta.
2. **Uma coisa por vez no pedido:** no topo, só o que fazer agora. Recados, extras, histórico e respostas viram botões que abrem a sua própria tela.
3. **Proposta mais fácil de ler:** o total em destaque e embaixo a divisão ("R$ 450 para começar + R$ 450 quando aprovar"); regras longas recolhidas.
4. **Palavras comuns:** Financeiro vira Pagamentos; protótipo, "a prévia do seu site"; chamado, "pedido de ajuda"; briefing, "seu pedido".
5. **Confirmações e avisos:** perguntas importantes (aprovar, desistir) numa janela do próprio site; mostrar a senha ao digitar; convite de avisos só no início, não em toda tela.

Como ficou no código: barra, janela de pergunta e botões das partes em `app/components/AreaCliente.tsx`; as partes do pedido em
`app/routes/cliente/pedido-parte.tsx` (`/cliente/pedido/:protocolo/recados`, `extras`, `proposta`, `respostas`, `historico`).

O texto do termo de trabalho não mudou: ele ainda diz "protótipo", e uma nota acima dele explica que é a prévia do site. As páginas
públicas e o painel da agência continuam com "briefing", "chamado" e "financeiro".

Percorrido de novo inteiro em 390 e 1366 px, sem erro de página nem sobra de lado. O pedido, que tinha de 3 a 5 telas de celular, ficou com 1 a 2,5.
