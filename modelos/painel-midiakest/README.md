# Ligar um site ao painel da Mídia Kest

Com este arquivo, o site pergunta ao painel a cada minuto se pode ficar no ar. O painel decide pela mensalidade ou pela escolha da agência.
Na mesma pergunta, ele manda quantas páginas foram abertas. É o número de visitas do relatório do mês. Só a quantidade: nenhum dado de
quem visitou, e robôs conhecidos ficam de fora.
Se o site nasceu da Base Kest, vão também as versões instaladas (`kest.json`), e a tela **Sites** mostra quem usa versão antiga.

## Passos

Site da Base Kest já vem com os passos 1 a 3 feitos. Nos outros:

1. Copie `painel-midiakest.mjs` para a raiz do site, sem mudar nada.
2. No `server-app.js`, antes dos arquivos estáticos e das rotas:

   ```js
   import { painelMidiaKest } from "./painel-midiakest.mjs";
   app.use(painelMidiaKest({ livres: ["/api/pagamentos/"] }));
   ```

   `livres` são os endereços que continuam respondendo com o site fora do ar. Coloque os avisos de pagamento do site (Mercado Pago,
   por exemplo), para uma venda já feita não se perder. Sem isso, chame só `painelMidiaKest()`.
3. No `Dockerfile`, confirme que o arquivo vai para a imagem final.
4. No painel, em **Sites**, ligue o pedido e copie as duas variáveis para o servidor do site: `MIDIAKEST_URL` e `MIDIAKEST_CHAVE`.
5. Reinicie o site. Em até 1 minuto o painel mostra "Conectado". Teste tirar do ar e colocar de volta.

## Como se comporta

| Situação | O que o site faz |
|---|---|
| Painel diz que pode | Funciona normalmente |
| Painel diz que não pode | Mostra "Site indisponível no momento" (código 503), sem falar em pagamento |
| Painel fora do ar, lento ou com erro | Fica como estava. O painel nunca derruba um site por engano |
| Site reinicia com o painel fora do ar | Abre no ar |
| Chave errada ou trocada | Fica como estava, e o painel mostra "Sem contato" |

`/robots.txt` sempre responde: é o endereço que o servidor usa para saber se o site está vivo.

Precisa de Node 22 ou mais novo e de um servidor no estilo do Express. Para outra tecnologia, a regra é a mesma: `GET
<MIDIAKEST_URL>/api/sites/estado` com `Authorization: Bearer <chave>` responde `{"ligado": true}` ou `{"ligado": false}`.
