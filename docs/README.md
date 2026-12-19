# Documentação da Mídia Kest

Memória do projeto. **Regra:** toda tarefa concluída atualiza o status abaixo e o documento da área.

Site da agência Mídia Kest (Agência de Sistemas Web). O trabalho dele é um só: fazer o visitante contar o que precisa
pelo briefing. Vai receber o tráfego dos posts patrocinados do Instagram. Substitui o antigo eversonsousa.com.br
(referência em `../../sites-recriar/eversonsousa`).

| Documento | Conteúdo |
|---|---|
| [design.md](design.md) | Cores, logo, fonte, movimento e regras do visual |
| [decisoes.md](decisoes.md) | O que foi decidido, quando e por quê |
| [plano-area-do-cliente.md](plano-area-do-cliente.md) | Plano: simulação, painel do cliente, pagamento, contrato e assistente |

## Como funciona

- Mesma base dos outros sites: React Router 8 + Express + MariaDB + Tailwind 4, `Dockerfile` para o Coolify.
- Textos, serviços, formatos, dúvidas e portfólio: `app/lib/site.ts`. Perguntas do briefing: `app/lib/briefing.ts`
  (a mesma lista alimenta formulário, validação, painel e e-mail).
- `/briefing` grava em `briefings` e devolve um protocolo. Precisa do banco: sem ele, só as páginas públicas abrem.
- Recursos que o cliente pode pedir: `app/lib/recursos.ts`. O código (`v`) é gravado nos pedidos e nos preços: não mudar.
- `/simular` e o briefing mostram o valor calculado em `app/lib/precos.ts` com a tabela de `/admin/precos` (tabela
  `configuracoes`, migration 002). Desligada ou sem preços, o site não mostra nada; quem está logado no painel vê a prévia.
- O valor é refeito no servidor no envio e fica gravado no pedido (`briefings.estimativa`).
- **Copiar prompt** no pedido: `app/lib/prompt.ts`. Sem nome, contato, orçamento nem link de arquivos.
- `/admin`: pedidos (o que espera por você primeiro), recados, protótipo, chamados, clientes, preços, anotações e campanha (`utm_*`).
- Situações do pedido, de quem é a vez e os textos que o cliente lê: `app/lib/pedidos.ts`.
- `/cliente`: pedidos, recados, resposta ao protótipo, ajuda (chamados) e conta. Contas em `app/lib/cliente.server.ts`,
  conversas em `app/lib/conversa.server.ts`. Toda consulta do cliente filtra pelo id dele.
- **Contratação** (`app/lib/contratacao.server.ts`): proposta → aceite → contrato → 1ª parcela → protótipo aprovado → 2ª parcela → entrega.
  Cada passo grava o registro e muda a situação na mesma transação. Tela da agência: `/admin/briefing/:id/contratacao`.
- `/admin/ajustes`: dados da agência, chave Pix e texto do contrato. A assinatura só libera sem `[DEFINIR` e com tudo preenchido
  (`pendenciasContrato` em `app/lib/contrato.ts`). O contrato assinado guarda o texto exato, o SHA-256, a data, o IP e o navegador.
- Pagamento: QR code e copia e cola do Pix gerados por nós (`app/lib/financeiro.ts`), com baixa manual no `/admin/financeiro`.
  "Já paguei" só pede conferência. Cada cobrança também aceita um link de pagamento externo.
- Mensalidades: criadas 10 dias antes de vencer, quando alguém abre um dos painéis (no máximo uma vez por hora). Sem tarefa agendada.
- Pedido com contrato ou cobrança não pode ser apagado (o banco também impede).
- **Assistente** (`app/lib/ajuda.ts` e `assistente.server.ts`): botão "Ajuda" nas páginas públicas, `/ajuda` e `/cliente/ajuda`. Ordem da resposta:
  cumprimento ou pedido de atendente → Gemini (se houver `GEMINI_API_KEY` e a IA estiver ligada) → busca nas respostas prontas → "não sei" com o caminho para uma pessoa.
  - A IA recebe só o texto de ajuda e as últimas 8 mensagens, sem e-mail, telefone, documento, Pix e protocolo (`mascarar`). Nada de pedido, conta ou pagamento.
  - Resposta que cite valor, prazo, porcentagem ou parcelas fora do texto de ajuda é descartada (`inventou`). A página sugerida sai de uma lista fechada (`PAGINAS`).
  - Limites: 250 respostas com IA por dia, 40 perguntas por conversa e 40 por hora por IP. Fila de 3 modelos: quando a cota de um acaba, entra o próximo.
  - Texto de ajuda: `DUVIDAS` e `SERVICOS` (`site.ts`), `USO` (`ajuda.ts`) e as respostas do dono em `/admin/assistente`. Mudou uma tela do cliente? Rever `USO`.
- **Quem não tem conta** escreve em `/ajuda` e acompanha em `/conversa/:token` (endereço secreto, calculado com o `SESSION_SECRET`: trocar o segredo derruba os endereços).
  É um chamado sem `cliente_id`. A identidade não é confirmada: nunca mandar link de senha ou de acesso por ali.
- A conta nasce de um link de uso único (`links_acesso`): no fim do briefing (7 dias) ou gerado no pedido, no `/admin`.
  Link de senha nova: `/admin/clientes`, ou por e-mail quando houver SMTP (`SMTP_*` e `BRIEFING_PARA`).
- Testes com banco: `scripts/cliente.test.ts`, `contratacao.test.ts` e `assistente.test.ts` só rodam em banco com nome terminado em `_teste` (o primeiro apaga as tabelas).
- Links de anúncio: `/servicos/landing-page?utm_source=instagram&utm_campaign=nome-da-campanha`.
- Rodar: `npm run dev` (banco novo: `npm run db:migrate` antes). Testes: `npm test`. Variáveis: `.env.example`.

## Endereço provisório

- Publicar o último commit: `bash scripts/publicar-provisorio.sh`. Commit sozinho **não** publica.
- Contêiner `midiakest-prov` (fora do Coolify), arquivos em `/srv/sites/midiakest`, banco e usuário `midiakest` no `mariadb-sites`.
- Variáveis: `/srv/sites/midiakest/app.env` (cópia em `projetos/_segredos/midiakest-vps.env`). Acesso ao painel: `projetos/_segredos/midiakest-painel.txt`.
- Quando houver domínio: criar o app no Coolify com as mesmas variáveis e o mesmo banco, depois `docker rm -f midiakest-prov`.

## Status

| Item | Status |
|---|---|
| Site completo: início, serviços (6 páginas), portfólio, planos, briefing, contato, termos, privacidade | ✅ 2026-12-18 (local) |
| Redesenho: abertura em 3D, cenas de rolagem, fonte nova | ✅ 2026-12-18 |
| Painel de briefings | ✅ 2026-12-18 (testado com arquivo local e com o MariaDB) |
| Logo em vetor, ícones, imagem de compartilhamento, foto de perfil para redes | ✅ |
| Endereço provisório na VPS: https://midiakest.189-24-17-85.sslip.io (fora do Google) | ✅ 2026-12-18, testado com o MariaDB |
| Publicação definitiva (domínio próprio) | ⏳ depende do domínio |
| Tudo dentro do site (área do cliente, pagamento, assistente) | Etapa 1 ✅ 2026-12-18 (simulação desligada até ter preços). Etapa 2 ✅ 2026-12-18 (conta, acompanhamento, protótipo, recados, chamados). Etapa 3 ✅ 2026-12-18 (proposta, contrato, parcelas, mensalidades; assinatura desligada até o contrato ficar pronto). Etapa 4 ✅ 2026-12-18 (assistente, atendimento sem conta, WhatsApp da agência retirado; IA desligada até ter a chave). |
| Instagram e posts patrocinados | 💤 |

## Próximos passos

1. Ajustes de visual e texto que o dono pedir (conferir no local e publicar no provisório).
2. Quando o dono criar a chave do Gemini: colocar `GEMINI_API_KEY` no `app.env` da VPS, recriar o contêiner e testar perguntas reais (até aqui a IA só foi testada com respostas simuladas).
   Confirmação automática de pagamento: quando o dono tiver conta no Asaas ou Mercado Pago.
3. Quando o dono tiver o domínio: trocar o e-mail de exemplo (`SITE` em `app/lib/site.ts`) e o domínio, criar
   repositório, banco e app no Coolify e testar o briefing em produção.
4. Depois de 04/01, quando a Yone Jalecos voltar do recesso, conferir se a captura ainda é igual ao site no ar.
5. Search Console e Pixel da Meta (exige aviso de cookies: copiar `app/analytics` do animeprofile e rever `/privacidade`).
6. Instagram: perfil, artes e textos dos posts patrocinados.

## Pendências suas

- [ ] Preencher `/admin/ajustes`: nome, CPF ou CNPJ, endereço, cidade do foro e chave Pix.
- [ ] Definir as regras marcadas com `[DEFINIR]` no contrato, pedir a revisão de um advogado e liberar a assinatura.
- [ ] Escolher Asaas ou Mercado Pago, se quiser confirmação automática e cartão.
- [ ] Criar a chave grátis do Gemini (aistudio.google.com/apikey, em um projeto novo só deste site e sem faturamento) e colar em `projetos/_segredos/midiakest-vps.env`, na linha `GEMINI_API_KEY=`.
- [ ] Ler em `/admin/assistente` o que o assistente responde e corrigir o que não estiver certo.
- [ ] Escolher o e-mail da agência, para os avisos e a recuperação de senha (sem ele, o painel gera os links).
- [ ] Ver a nova versão e dizer o que mudar no visual e nos textos.
- [ ] Comprar o domínio (`midiakest.com.br` é provisório; disponibilidade não conferida).
- [ ] Preencher os preços em `/admin/precos`, ver a prévia e ligar a simulação (até lá o site diz que o valor vai na proposta).
- [ ] Criar o e-mail da agência (o do site é **de exemplo** e não funciona).
