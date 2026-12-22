# Plano: gerador de posts do Instagram

**Pedido do dono (2026-12-22):** gerar no próprio painel os posts da Mídia Kest (trabalhos, chamadas, memes, dicas),
baixar a imagem ou o vídeo e publicar à mão. Sem ligação automática com o Instagram por enquanto.

**Decisões já tomadas:** fica no painel, com um acesso novo "Redes" que entra na função Administração e numa função nova
"Marketing". Primeiro imagens (feed, carrossel, story); vídeo na etapa 2, **sem voz** (música livre ou silêncio).
Os textos vêm sugeridos pela IA (Gemini, a mesma chave do Assistente) e o dono ajusta antes de gerar.

> **Situação (2026-12-22):** etapa 1 (imagens) pronta em `/admin/redes`. Visual escolhido: **A · Corte**. Etapa 2 (vídeo) pronta no mesmo dia: formato Vídeo em todos os tipos.
> Vídeo: `app/redes/video.server.ts` (camadas em PNG + `ffmpeg-static`, um por vez, prioridade baixa, arquivo some em 1 h), `musica.ts` (trilhas próprias, feitas por código), rota `redes-video.ts`.
> Mudou em relação ao plano: **todo post tem imagem** (pedido do dono), escolhida no campo Imagem: site do portfólio, arte da marca ou foto enviada;
> o carrossel baixa um JPEG por slide, sem ZIP; trabalhos fora do ar podem aparecer (liberado pelo dono).
> Código: `app/redes/` (`tipos.ts`, `arte.server.ts`, `posts.server.ts`), tela `app/routes/admin/redes.tsx`, tabela `redes_posts`, teste `scripts/redes.test.ts`.

## Visual (escolhido: A)

| | Opção | Ideia |
|---|---|---|
| ![A](instagram/conceito-A.webp) | **A · Corte** | Preto com o rasgo verde de 40,8° da abertura do site. A amostra fica em cima do corte. Mais "cara da marca". |
| ![B](instagram/conceito-B.webp) | **B · Editorial claro** | Menta e branco, frase grande, amostra levemente inclinada. Mais calmo, contrasta com o feed escuro de outros. |
| ![C](instagram/conceito-C.webp) | **C · Verde chapado** | Fundo verde inteiro, texto preto, amostra com moldura preta e selo ("NO AR"). Mais chamativo no feed. |

Dá para alternar: a ideia é cada tipo de post ter seu fundo dominante (regra de harmonia de `design.md`), por exemplo
trabalhos em A, chamadas em C, dicas em B. O dono escolhe a principal; as outras viram variações.

## Tipos de post (etapa 1)

| Tipo | De onde vêm os dados | Formatos |
|---|---|---|
| **Trabalho** | Portfólio de `app/lib/site.ts` + imagens de `public/portfolio` | Feed, carrossel (capa + 2–4 recortes da página + "peça o seu"), story |
| **Chamada** | Serviços e formatos de `site.ts` ("Site entregue", "Site cuidado", tipos de site) | Feed, story |
| **Dica** | Texto livre (ex.: "3 sinais de que seu site está lento") | Carrossel (capa + 1 ideia por slide + fecho) |
| **Meme** | Arte própria: frase de cima/baixo sobre fundo da marca ou um "antes × depois" de site | Feed, story |
| **Depoimento** | Depoimentos aprovados em `/admin/depoimentos` | Feed, story |

**Memes:** nada de templates de meme famosos nem imagens de terceiros (direito autoral). Só texto e formas da marca, ou
imagem enviada pelo próprio dono, que confirma ter direito de uso.

## Tela `/admin/redes`

1. Escolher o tipo e, se for trabalho, qual projeto.
2. **"Sugerir textos"**: o Gemini devolve título, texto da arte e legenda com hashtags (JSON). Os campos ficam editáveis.
   Sem chave ou sem cota, os campos vêm com um texto padrão do próprio projeto (ninguém fica travado).
3. Escolher formato (feed 1080×1350, story 1080×1920, carrossel) e variação de fundo.
4. **Prévia** ao lado, gerada no servidor (a mesma imagem que será baixada).
5. **Baixar**: JPEG (um slide) ou ZIP (carrossel). Botão "Copiar legenda".
6. **Histórico**: cada post gerado fica salvo (tabela `posts`), com marcação "publicado em" que o dono clica depois de postar.
   Serve para não repetir trabalho e para a IA variar o texto.

## Como funciona por dentro

- Reaproveita o módulo do Respawnou (`app/social/render/`): JSX → **satori** → SVG → **sharp** → JPEG. Sem navegador.
- Fonte: Host Grotesk em 400/500/700, gerada do arquivo variável (o satori não lê woff2 nem fonte variável) e guardada em `app/redes/fontes/`.
- Pastas: `app/redes/modelos/*.tsx` (um modelo por tipo), `app/redes/render.server.ts`, `app/redes/textos.server.ts` (Gemini, mesma fila de modelos do Assistente), `app/routes/admin/redes.tsx`.
- Imagens ficam no disco do contêiner só durante o download (gera de novo pela prévia se precisar); no banco vai só o texto.
- Acesso `redes` em `app/lib/acessos.ts`, menu "Redes" e função `marketing` só com `redes` (não vê pedidos, clientes nem valores).

## Etapa 2: vídeo (depois que a etapa 1 estiver aprovada)

- Reels/story de 8–15 s, **sem voz**: a página do trabalho rolando dentro da moldura da marca, texto entrando, fecho com a logo.
- ffmpeg (`ffmpeg-static`, como no Respawnou) monta os quadros; trilha opcional de música livre de direitos (pasta com
  faixas que o dono escolhe, com a licença anotada) ou silêncio.
- MP4 1080×1920 para baixar.

## Ordem de trabalho

1. Dono escolhe o visual (A, B ou C).
2. Fontes, render e o modelo "Trabalho" (feed + story) com a prévia na tela. Testar com 2–3 projetos.
3. Carrossel e ZIP; tipos Chamada, Dica, Meme e Depoimento.
4. Sugestão de textos pelo Gemini e histórico.
5. Etapa 2 (vídeo).

## Cuidados

- Nenhum dado de cliente nos posts além do que já está no portfólio público e de depoimentos aprovados.
- Sites de cliente fora do ar (Level Cards, jalecos sem link) podem aparecer: liberado pelo dono em 2026-12-22.
- Depoimento sai com a arte da marca por padrão: a tela de outro projeto pareceria ser a do cliente que falou.
- O repositório é público: nada de chave no código; a do Gemini já está no Coolify.
