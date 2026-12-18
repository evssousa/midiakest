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
  (a mesma lista alimenta formulário, validação, painel, e-mail e WhatsApp).
- `/briefing` grava em `briefings` (migration 001) e devolve um protocolo. Sem banco: em desenvolvimento usa
  `data/briefings.json`; em produção avisa a pessoa e oferece o WhatsApp.
- Recursos que o cliente pode pedir: `app/lib/recursos.ts`. O código (`v`) é gravado nos pedidos e nos preços: não mudar.
- `/simular` e o briefing mostram o valor calculado em `app/lib/precos.ts` com a tabela de `/admin/precos` (tabela
  `configuracoes`, migration 002). Desligada ou sem preços, o site não mostra nada; quem está logado no painel vê a prévia.
- O valor é refeito no servidor no envio e fica gravado no pedido (`briefings.estimativa`).
- **Copiar prompt** no pedido: `app/lib/prompt.ts`. Sem nome, contato, orçamento nem link de arquivos.
- `/admin`: lista, situação, anotações, resposta por WhatsApp/e-mail e de qual campanha veio (`utm_*`).
- Links de anúncio: `/servicos/landing-page?utm_source=instagram&utm_campaign=nome-da-campanha`.
- Rodar: `npm run dev`. Testes: `npm test`. Variáveis: `.env.example`.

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
| Tudo dentro do site (área do cliente, pagamento, assistente) | Etapa 1 ✅ 2026-12-18 (simulação desligada até ter preços). Etapas 2 a 4 ⏳ |
| Instagram e posts patrocinados | 💤 |

## Próximos passos

1. Ajustes de visual e texto que o dono pedir (conferir no local e publicar no provisório).
2. Etapa 2 de [plano-area-do-cliente.md](plano-area-do-cliente.md): conta do cliente, acompanhamento, protótipo, recados e chamados.
3. Quando o dono tiver o domínio: trocar os contatos de exemplo (`SITE` em `app/lib/site.ts`) e o domínio, criar
   repositório, banco e app no Coolify e testar o briefing em produção.
4. Depois de 04/01, quando a Yone Jalecos voltar do recesso, conferir se a captura ainda é igual ao site no ar.
5. Search Console e Pixel da Meta (exige aviso de cookies: copiar `app/analytics` do animeprofile e rever `/privacidade`).
6. Instagram: perfil, artes e textos dos posts patrocinados.

## Pendências suas

- [ ] Responder às decisões que faltam no fim do plano da área do cliente (parcelas, provedor de pagamento, IA).
- [ ] Ver a nova versão e dizer o que mudar no visual e nos textos.
- [ ] Comprar o domínio (`midiakest.com.br` é provisório; disponibilidade não conferida).
- [ ] Preencher os preços em `/admin/precos`, ver a prévia e ligar a simulação (até lá o site diz que o valor vai na proposta).
- [ ] Criar WhatsApp e e-mail da agência (os do site são **de exemplo** e não funcionam).
