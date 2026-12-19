# Modelos da Mídia Kest

O que todo projeto de cliente copia ao começar. O prompt do painel (`/admin`, "Copiar prompt") manda a IA ler este arquivo primeiro.

| Pasta | O que é | Quando usar |
|---|---|---|
| [docs/](docs/) | Esqueleto da pasta `docs/` do projeto | Sempre, na fase 0 |
| [painel-midiakest/](painel-midiakest/) | Arquivo que liga o site ao painel da agência (no ar, fora do ar) | Todo **site cuidado**, na fase 4 |

Designs de base por tipo de site ainda não existem. Plano em `../docs/ecossistema.md`.

## Como começar um projeto

1. Crie `projetos/<cliente>` ao lado dos outros sites e copie `modelos/docs` para `docs/`.
2. Troque tudo o que está entre colchetes. O que ainda não se sabe vira linha em `## Pendências suas`, não fica em colchetes.
3. Apague o documento que não se aplica (projeto sem banco não tem `banco-de-dados.md`) e tire a linha dele do README.
4. Siga as fases do prompt, uma de cada vez, com o OK do dono entre elas.

## Regras que valem para todos

- `docs/README.md` é lido no começo de cada tarefa e atualizado no fim. É dele que sai o plano do dia.
- Decisão tomada vai para `decisoes.md` com data e motivo, mesmo a pequena.
- Contato, orçamento e senhas do cliente não entram no projeto. Ficam no painel e nas variáveis do servidor.
- Nada de um cliente é reaproveitado em outro sem tirar marca, textos e imagens.
- Uma melhoria feita aqui vale para os próximos projetos. Nos antigos, só entra se for pedida.
