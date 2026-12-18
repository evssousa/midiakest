# Documentação da Mídia Kest

Memória do projeto. **Regra:** toda tarefa concluída atualiza o status abaixo e o documento da área.

Site da agência Mídia Kest (Agência de Sistemas Web). O trabalho dele é um só: fazer o visitante contar o que precisa
pelo briefing. Vai receber o tráfego dos posts patrocinados do Instagram. Substitui o antigo eversonsousa.com.br
(referência em `../../sites-recriar/eversonsousa`).

| Documento | Conteúdo |
|---|---|
| [design.md](design.md) | Cores, logo, fonte, movimento e regras do visual |
| [decisoes.md](decisoes.md) | O que foi decidido, quando e por quê |

## Como funciona

- Mesma base dos outros sites: React Router 8 + Express + MariaDB + Tailwind 4, `Dockerfile` para o Coolify.
- Textos, serviços, formatos, dúvidas e portfólio: `app/lib/site.ts`. Perguntas do briefing: `app/lib/briefing.ts`
  (a mesma lista alimenta formulário, validação, painel, e-mail e WhatsApp).
- `/briefing` grava em `briefings` (migration 001) e devolve um protocolo. Sem banco: em desenvolvimento usa
  `data/briefings.json`; em produção avisa a pessoa e oferece o WhatsApp.
- `/admin`: lista, situação, anotações, resposta por WhatsApp/e-mail e de qual campanha veio (`utm_*`).
- Links de anúncio: `/servicos/landing-page?utm_source=instagram&utm_campaign=nome-da-campanha`.
- Rodar: `npm run dev`. Testes: `npm test`. Variáveis: `.env.example`.

## Status

| Item | Status |
|---|---|
| Site completo: início, serviços (6 páginas), portfólio, planos, briefing, contato, termos, privacidade | ✅ 2026-12-18 (local) |
| Painel de briefings | ✅ 2026-12-18 (testado com arquivo local; falta testar no MariaDB) |
| Logo em vetor, ícones, imagem de compartilhamento, foto de perfil para redes | ✅ |
| Publicar na VPS | 💤 por decisão do dono (2026-12-18), só local por enquanto |
| Instagram e posts patrocinados | 💤 |

## Próximos passos

1. Ajustes de visual e texto que o dono pedir, sempre no local.
2. Quando o dono decidir publicar: trocar os contatos de exemplo (`SITE` em `app/lib/site.ts`) e o domínio, criar
   repositório, banco e app no Coolify e testar o briefing em produção.
3. Search Console e Pixel da Meta (exige aviso de cookies: copiar `app/analytics` do animeprofile e rever `/privacidade`).
4. Instagram: perfil, artes e textos dos posts patrocinados.

## Pendências suas

- [ ] Ver o site e dizer o que mudar no visual e nos textos.
- [ ] Comprar o domínio (`midiakest.com.br` é provisório; disponibilidade não conferida).
- [ ] Definir os preços dos dois formatos (até lá o site diz que o valor vai na proposta).
- [ ] Criar WhatsApp e e-mail da agência (os do site são **de exemplo** e não funcionam).
