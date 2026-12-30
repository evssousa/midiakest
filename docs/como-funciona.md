# Como o site funciona

Referência técnica. O que falta fazer está no [README.md](README.md).

## Como funciona

- Mesma base dos outros sites: React Router 8 + Express + MariaDB + Tailwind 4, `Dockerfile` para o Coolify.
- Textos, serviços, formatos, dúvidas e portfólio: `app/lib/site.ts`. Perguntas do briefing: `app/lib/briefing.ts`
  (a mesma lista alimenta formulário, validação, painel e e-mail).
- `/briefing` grava em `briefings` e devolve um protocolo. Precisa do banco: sem ele, só as páginas públicas abrem.
- **Visual do site** (pergunta obrigatória do briefing): a partir de um modelo nosso, incluído, ou exclusivo, criado do zero, que soma 50% do valor do tipo de projeto (`exclusivoPct`, em `/admin/precos`) e dá direito a 2 rodadas de ajuste no desenho (`RODADAS`, em `briefing.ts`). As rodadas entram no texto da proposta e no termo assinado.
- **Modelos** (`/modelos`): os modelos da Base Kest, com vídeo da rolagem, exemplo navegável em `/modelos/<código>/` e "Quero este", que abre o briefing com o modelo marcado. A escolha vai no `pedido.json`. Os exemplos saem por `scripts/make-modelos.mjs`: landing page, do desenho; institucional, do próprio layout da Base Kest (`scripts/exemplo-do-layout.mjs`), com um arquivo por página (`/modelos/<código>/equipe` é `equipe.html`). Mudou o layout, gerar de novo; negócio inventado, sempre avisado, fora dos buscadores, e o botão do WhatsApp só mostra a mensagem. Tipo desativado em Preços some da página.
- **Pastas no computador:** `projetos/midiakest/` tem `site` (este repositório, público), `base` (Base Kest), `desenhos` e `clientes/<nome>`, cada uma com o seu git. As três últimas são privadas, na organização `midiakest` do GitHub.
- Recursos que o cliente pode pedir: `app/lib/recursos.ts`. O código (`v`) é gravado nos pedidos e nos preços: não mudar.
- O cliente só vê o preço **no fim do briefing**: tela "Calculando o orçamento...", valor total do formato escolhido (os dois, para quem marcou que não sabe) e "Alterar o briefing", que recalcula.
  A conta roda no servidor (`app/routes/orcamento.ts` + `app/lib/precos.ts`, tabela de `/admin/precos`, `configuracoes`); a tabela nunca vai para o navegador.
  Desligado ou sem preços, o briefing termina na revisão, sem valor. `/simular` é a prévia, só para a agência.
- **Desativar** em `/admin/precos`: `desativados` (`precos.ts`) e `foraDoSite` (`store.server.ts`) tiram o item do que é oferecido e aceito, com o orçamento ligado ou não. Textos corridos (descrição do site, rodapé) não mudam sozinhos.
- **Recibo** de cada cobrança paga (`app/lib/recibo.ts`, `app/components/Recibo.tsx`): cliente em `/cliente/financeiro/:id/recibo`, agência em `/admin/financeiro/:id/recibo`. Usa o nome e o CPF de `/admin/ajustes`; imprimir ou salvar em PDF pelo navegador. A agência não emite nota fiscal.
- O valor é refeito no servidor no envio e fica gravado no pedido (`briefings.estimativa`).
- **Copiar prompt** no pedido: `app/lib/prompt.ts`. Segue o padrão dos nossos sites: pasta `docs/` primeiro, fases com o OK do dono, e os modelos de `modelos/`.
  Sem nome, contato, orçamento nem link de arquivos.
- `/admin`: Início com tudo o que espera pela pessoa (`lib/fila.server.ts`). `/admin/pedidos`: a lista. `/admin/briefing/:id`: o que fazer agora (`lib/passo.ts`) e um botão por assunto, cada um em `/admin/briefing/:id/<assunto>`. Telas longas em partes: `?parte=` abre uma delas.
- **Redes** (`/admin/redes`, acesso `redes`, função Marketing): gera os posts do Instagram (imagem ou vídeo curto sem voz para baixar, e legenda), com textos sugeridos pelo Gemini. Todo post tem imagem. A publicação é manual.
- **Equipe** (`/admin/equipe`): cada pessoa com uma ou mais funções. Toda página e ação do painel passa por `exigir(request, "<acesso>")`. Regras em [equipe.md](equipe.md).
- **Avisos no aparelho** (`app/lib/avisos.server.ts`, `public/sw.js`): notificação do navegador para cliente e equipe, ligada em Conta. As chaves nascem sozinhas em `configuracoes` (`push`):
  apagá-las desliga todos os aparelhos. O aviso da agência vai para quem tem o acesso ou, se o pedido tem responsável com aparelho ligado, só para ele.
- **Arquivos** (`app/lib/arquivos.server.ts`): nos recados e chamados, guardados no banco. Até 10 MB cada, 5 por envio e 200 MB por conversa. Só imagem conferida abre na tela; o resto baixa.
  Quem não tem conta não envia nem recebe. Todo arquivo passa por `/arquivo/:id`, que confere o dono.
- **Responsável e prazo** por pedido, **conferência da entrega** (`app/lib/conferencia.ts`; sem ela completa, ninguém conclui) e **comentários no protótipo** ([prototipo.md](prototipo.md)).
- **Extras** e **indicação** (`/admin/extras`, a partir de Preços): vazios e desligados até o dono definir os valores. Extra pago vira tarefa no pedido. O crédito nasce na 1ª parcela do indicado
  e o financeiro usa em Contratação. O desconto do indicado é aplicado por quem faz a proposta.
- **Origem dos pedidos** (`/admin/origens`), **depoimentos** (`/admin/depoimentos`) e **respostas prontas** (`/admin/respostas`): links em Pedidos, Clientes e Ajuda.
- **Relatório do mês** (`app/lib/relatorio.server.ts`): visitas (contadas pelo `painel-midiakest.mjs`), tempo no ar e o que foi feito. Só números medidos. A rotina confere os sites a cada 5 minutos
  e avisa a agência depois de 2 falhas seguidas.
- Situações do pedido, de quem é a vez e os textos que o cliente lê: `app/lib/pedidos.ts`.
- `/cliente`: início, pagamentos, ajuda e conta. O pedido mostra só o que fazer agora; recados, extras, proposta, respostas e histórico têm tela própria.
  Para o cliente, protótipo é "a prévia do seu site", chamado é "pedido de ajuda" e financeiro é "Pagamentos". Contas em `app/lib/cliente.server.ts`,
  conversas em `app/lib/conversa.server.ts`. Toda consulta do cliente filtra pelo id dele.
- **Contratação** (`app/lib/contratacao.server.ts`): proposta → aceite → termo de trabalho (no código, `contrato`) → 1ª parcela → protótipo aprovado → 2ª parcela → entrega.
  Cada passo grava o registro e muda a situação na mesma transação. Tela da agência: `/admin/briefing/:id/contratacao`.
- `/admin/ajustes`: dados da agência, chave Pix e texto do termo. A assinatura só libera sem `[DEFINIR` e com tudo preenchido
  (`pendenciasContrato` em `app/lib/contrato.ts`). O termo assinado guarda o texto exato, o SHA-256, a data, o IP e o navegador.
- **Sites dos clientes** (`/admin/sites`, `app/lib/sites.server.ts`): cada site cuidado pergunta ao painel se pode ficar no ar. Sai e volta sozinho pela mensalidade, ou à mão.
- **Mercado Pago** (`app/lib/mercadopago.server.ts`): com `MERCADO_PAGO_ACCESS_TOKEN`, o cliente paga por Pix ou cartão e a baixa é sozinha. Sem ele, vale o item abaixo.
- Pagamento sem provedor: QR code e copia e cola do Pix gerados por nós (`app/lib/financeiro.ts`), com baixa manual no `/admin/financeiro`.
  "Já paguei" só pede conferência. Cada cobrança também aceita um link de pagamento externo.
- Mensalidades: ligadas sozinhas quando o pedido vai para Concluído, e criadas 10 dias antes de vencer.
- **Rotina** (`app/lib/rotina.server.ts`): o `server-app.js` chama `/api/rotina` a cada 5 minutos, com um segredo novo a cada início. Cuida de mensalidades, pagamentos, sites e lembretes.
  No `npm run dev` ela não roda.
- Pedido com termo assinado ou cobrança não pode ser apagado (o banco também impede).
- **Assistente** (`app/lib/ajuda.ts` e `assistente.server.ts`): botão "Ajuda" nas páginas públicas, `/ajuda` e `/cliente/ajuda`. Ordem da resposta:
  cumprimento ou pedido de atendente → Gemini (se houver `GEMINI_API_KEY` e a IA estiver ligada) → busca nas respostas prontas → "não sei" com o caminho para uma pessoa.
  - A IA recebe só o texto de ajuda e as últimas 8 mensagens, sem e-mail, telefone, documento, Pix e protocolo (`mascarar`). Nada de pedido, conta ou pagamento.
  - Resposta que cite valor, prazo, porcentagem ou parcelas fora do texto de ajuda é descartada (`inventou`). A página sugerida sai de uma lista fechada (`PAGINAS`).
  - Limites: 250 respostas com IA por dia, 40 perguntas por conversa e 40 por hora por IP. Fila de 4 modelos (`MODELOS`): quando um passa da cota ou demora, entra o próximo. A cota também é por minuto.
  - Texto de ajuda: `DUVIDAS` e `SERVICOS` (`site.ts`), `USO` (`ajuda.ts`) e as respostas do dono em `/admin/assistente`. Mudou uma tela do cliente? Rever `USO`.
- **Quem não tem conta** escreve em `/ajuda` e acompanha em `/conversa/:token` (endereço secreto, calculado com o `SESSION_SECRET`: trocar o segredo derruba os endereços).
  É um chamado sem `cliente_id`. A identidade não é confirmada: nunca mandar link de senha ou de acesso por ali.
- A conta nasce de um link de uso único (`links_acesso`): no fim do briefing (7 dias) ou gerado no pedido, no `/admin`.
  Link de senha nova: `/admin/clientes`, ou por e-mail quando houver SMTP (`SMTP_*` e `BRIEFING_PARA`).
- Testes com banco: `scripts/cliente.test.ts`, `contratacao.test.ts`, `assistente.test.ts`, `equipe.test.ts`, `ecossistema.test.ts` e `ideias.test.ts` só rodam em banco com nome terminado em `_teste` (o primeiro apaga as tabelas). Sem banco na máquina, serve o MariaDB 11.4 portátil (zip oficial); MySQL não aceita as migrations.
- Links de anúncio: `/servicos/landing-page?utm_source=instagram&utm_campaign=nome-da-campanha`.
- Rodar: `npm run dev` (banco novo: `npm run db:migrate` antes). Testes: `npm test`. Variáveis: `.env.example`.

## Publicação

- No ar em **https://midiakest.com.br** (Coolify, desde 22/12). **Cada push na `main` publica sozinho.** Detalhes: [deploy-vps.md](deploy-vps.md).
- Variáveis no app do Coolify (cópia em `projetos/_segredos/midiakest-vps.env`). Acesso ao painel: `projetos/_segredos/midiakest-painel.txt`.
