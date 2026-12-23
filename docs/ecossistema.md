# Ecossistema: os sites dos clientes dentro da Mídia Kest

Pedido do dono em 2026-12-19: a agência só desenvolve e muda a situação do pedido. Cobrar, confirmar pagamento, tirar do ar e
colocar de volta acontece sozinho, e tudo também pode ser feito à mão no painel. WhatsApp é o último recurso.

## O que acontece sozinho

| Quando | O que o sistema faz |
|---|---|
| Cliente assina o termo | Cria a 1ª parcela |
| Pagamento entra no Mercado Pago | Dá baixa, muda a situação do pedido e libera a próxima etapa |
| Cliente aprova o protótipo | Cria a 2ª parcela |
| Agência muda para **Concluído** (site cuidado) | Liga a mensalidade da proposta. A primeira vence um mês depois, no mesmo dia (no máximo dia 28) |
| 10 dias antes de vencer | Cria a mensalidade do mês |
| 3 dias antes, e de novo quando atrasa | Lembra o cliente no aparelho, se ele ligou os avisos, e por e-mail, quando a agência tiver um |
| Dia seguinte ao vencimento | Soma a multa de 2% |
| Mais de 5 dias corridos de atraso | Tira o site do ar |
| Pagamento confirmado | Coloca o site no ar em até 1 minuto |
| 1ª parcela de um cliente indicado | Dá o crédito a quem indicou, se a indicação estiver ligada |
| Extra pago | Vira tarefa no pedido e avisa quem desenvolve |
| Site sem responder por 2 verificações seguidas (uns 10 minutos) | Avisa quem cuida dos sites, e avisa de novo quando volta |
| Prazo de um pedido chega | Avisa a pessoa responsável, uma vez |
| Começo do mês | Avisa o cliente do site cuidado que o relatório está pronto |

Quem roda isso é `app/lib/rotina.server.ts`, chamado pelo próprio servidor a cada 5 minutos. Não há tarefa agendada fora do site.

## Como o painel liga e desliga um site

```
site do cliente ── a cada 1 minuto: "posso ficar no ar?" + chave ──▶ painel
                ◀── {"ligado": true ou false} ──────────────────────
```

- Dentro de cada site fica um arquivo só: `modelos/painel-midiakest/painel-midiakest.mjs`. Passo a passo no README ao lado dele.
- O painel calcula a resposta na hora (`deveFicarNoAr` em `app/lib/sites.server.ts`): a escolha da agência vale mais; no automático, decide a
  mensalidade. Quem avisou "Já paguei" (Pix manual) não sai do ar enquanto a agência confere; se não entrou, use **Não recebi** no Financeiro.
- Tela: `/admin/sites`. Cada site tem **uma chave**. O banco guarda só o código dela (SHA-256); ela aparece uma vez, ao criar ou trocar.
- **Site que já existia antes do painel:** em Sites, "Adicionar um site que já existe". Escolha a conta do cliente, o nome, o endereço e, se houver, a
  mensalidade. Entra como Concluído, sem briefing nem termo. Sem mensalidade, nunca sai do ar sozinho. Precisa do acesso Contas dos clientes.
- O painel reconhece a chave, não o repositório: o código pode ficar em qualquer conta do GitHub e em qualquer servidor.
- O visitante vê "Site indisponível no momento", sem falar em pagamento: cobrança não pode expor o cliente. O motivo aparece só para ele, em `/cliente`.
- Código 503: o Google entende como temporário.

### Por que assim

| Opção | Por que não |
|---|---|
| Painel manda o Coolify parar o site | Precisaria guardar no site público uma chave que controla **todos** os sites do servidor |
| Regra no proxy do servidor (Traefik) | Se o painel caísse, todos os sites cairiam juntos. Também mexeria no proxy dos 4 sites próprios |
| **O site pergunta ao painel** (escolhida) | Se o painel cair, nada muda. Cada site tem a própria chave e funciona em qualquer servidor |

Limite: quem tem acesso ao código do site pode retirar o arquivo. Por isso vale para **site cuidado**, que fica no nosso servidor. No **site
entregue**, os arquivos são do cliente e já foram pagos: o painel não controla.

### Sites ligados

| Site | Repositório | Liberado com o site fora do ar | Mensalidade |
|---|---|---|---|
| CriaSite | evssousa/criasite | nada | não |
| Vibecoin | evssousa/vibecoin | nada | não |
| Respawnou | evssousa/respawnou | `/api/patrocinado/mp` | não |
| Animeprofile | evssousa/animeprofile | `/api/public/payments/` | não |

Ficam na conta de cliente do dono. As chaves estão só nas variáveis de cada app no Coolify.

## Mercado Pago

- Mesmo caminho do respawnou e do animeprofile: Checkout Pro pela API de Orders, sem SDK (`app/lib/mercadopago.server.ts`).
- A baixa só acontece depois de **consultar** o pagamento na API. O aviso sozinho, ou a volta do cliente, não provam nada.
- Referência `mkt-<tentativa>`: a mesma conta recebe dos outros sites (`rsp-`, `anp-`), e cada um só olha os seus.
- Cada tentativa fica em `pagamentos_mp`. O endereço vale 3 dias; se a multa entrar, o antigo é cancelado e nasce outro com o valor novo.
- Aviso perdido: a rotina confere as tentativas abertas a cada 5 minutos.
- Pagamento em dobro, valor diferente e devolução não são resolvidos sozinhos: aparecem no topo do Financeiro.
- Sem `MERCADO_PAGO_ACCESS_TOKEN`, o site volta ao Pix com "Já paguei" e baixa manual.

### Ligar (uma vez)

1. No painel de desenvolvedor do Mercado Pago, na **mesma conta**, criar a aplicação **Mídia Kest** (Checkout Pro, API de Orders).
2. Em Webhooks, modo de produção: `https://<endereço do site>/api/mercadopago`, evento **Order (Mercado Pago)**. Copiar a assinatura secreta.
3. Colocar em `_segredos/midiakest-vps.env` e no servidor: `MERCADO_PAGO_ACCESS_TOKEN` (produção) e `MERCADO_PAGO_WEBHOOK_SECRET`.
4. Criar uma cobrança avulsa de R$ 1, pagar por Pix e conferir a baixa automática. Estornar pelo aplicativo do Mercado Pago e ver o aviso no Financeiro.

## O que os sites ainda podem conversar com o painel

Só entra quando fizer falta. Todos usam a mesma chave e a mesma pergunta de 1 em 1 minuto.

| Ideia | Para quê | Status |
|---|---|---|
| Versão publicada e última cópia de segurança | Saber quais sites estão desatualizados | 💤 |
| Visitas do mês | O cliente vê no relatório do mês | ✅ 2026-12-19 |
| Aviso no topo do site, só para o dono dele | Lembrar do vencimento dentro do painel do site | 💤 |
| Criar o site no servidor pelo painel | Menos passos na publicação | 💤 avaliar com 5 ou mais clientes |

## Designs de base por tipo

> Substituído em 2026-12-22 por [plano-base-de-sites.md](plano-base-de-sites.md). O texto abaixo é o histórico.

Pedido do dono, para decidir depois. **Recomendação: não criar telas prontas agora.** Os primeiros projetos de cada tipo mostram o que se repete.

- O que compensa reaproveitar é a **função**: agendamento, carrinho, painel de artigos, formulário, área com login. Cada uma vira pasta em `modelos/`
  depois de usada em um cliente e limpa de marca e textos.
- O visual continua próprio de cada cliente. Vários clientes com a mesma cara tiram o valor da agência, e o prompt já pede direções diferentes.
- Ordem pela procura: olhar em `/admin` quais tipos e recursos os briefings mais pedem. Rever com 3 projetos entregues.

## Status

| Item | Status |
|---|---|
| Prompt no padrão dos nossos sites e pasta `modelos/` | ✅ 2026-12-19 |
| Ligar e desligar sites pelo painel e pela mensalidade | ✅ 2026-12-19 . Ligados: criasite, vibecoin, respawnou e animeprofile. No criasite, testado em produção: saiu do ar em 2 s e voltou em 1 min |
| Mercado Pago | 🔄 programado e testado com um servidor simulado; falta a aplicação do dono e o teste real de R$ 1 |
| Lembretes por e-mail | 🔄 prontos; dependem do e-mail da agência |
| Designs de base | ❓ rever com 3 projetos entregues |
