# Modelos da Mídia Kest

O que todo projeto de cliente copia ao começar. O prompt do painel (`/admin`, "Copiar prompt") manda a IA ler este arquivo primeiro.

| Pasta | O que é | Quando usar |
|---|---|---|
| [docs/](docs/) | Esqueleto da pasta `docs/` do projeto | Sempre, na fase 0 |
| [painel-midiakest/](painel-midiakest/) | Arquivo que liga o site ao painel da agência (no ar, fora do ar) | Todo **site cuidado**, na fase 4 |

| `https://<endereço da agência>/revisar.js` | Comentários do cliente em cima do protótipo | Todo **protótipo**, na fase 4 |

## Comentários em cima do protótipo

Site da Base Kest: basta `PROTOTIPO=1` no servidor. Nos outros:

1. Coloque esta linha no `<head>` do protótipo, com o endereço atual da agência:

   ```html
   <script src="https://ENDERECO-DA-AGENCIA/revisar.js" defer></script>
   ```
2. Deixe o protótipo abrir dentro do painel. No servidor dele, não envie `X-Frame-Options` e envie
   `Content-Security-Policy: frame-ancestors 'self' https://ENDERECO-DA-AGENCIA`.
3. No painel, envie o protótipo e abra o pedido: se a tela de comentários não carregar o arquivo, ela avisa.
4. **Antes de publicar o site de verdade**, tire a linha do `<head>` e volte a proibir a abertura dentro de outros sites.

Fora da tela de revisão o arquivo não faz nada, nem guarda dados de quem visita.

Layouts e sistemas prontos ficam na Base Kest, repositório privado em `../../base`. Plano em `../docs/plano-base-de-sites.md`.

## Como começar um projeto

Com layout pronto (o pedido no painel diz), o `novo-site` da Base Kest cria a pasta em `../../clientes/`. Sem layout:

1. Crie `../../clientes/<cliente>`, com git próprio e repositório privado na organização `midiakest`, e copie `modelos/docs` para `docs/`.
2. Troque tudo o que está entre colchetes. O que ainda não se sabe vira linha em `## Pendências suas`, não fica em colchetes.
3. Apague o documento que não se aplica (projeto sem banco não tem `banco-de-dados.md`) e tire a linha dele do README.
4. Siga as fases do prompt, uma de cada vez, com o OK do dono entre elas.

## Regras que valem para todos

- `docs/README.md` é lido no começo de cada tarefa e atualizado no fim. É dele que sai o plano do dia.
- Decisão tomada vai para `decisoes.md` com data e motivo, mesmo a pequena.
- Contato, orçamento e senhas do cliente não entram no projeto. Ficam no painel e nas variáveis do servidor.
- Nada de um cliente é reaproveitado em outro sem tirar marca, textos e imagens.
- Uma melhoria feita aqui vale para os próximos projetos. Nos antigos, só entra se for pedida.
