# Arquitetura

## Tecnologia

- React Router 8 com SSR, Express, Tailwind 4, TypeScript estrito, Vite, Node 24.
- [MariaDB com `mysql2`, migrations aplicadas pelo servidor ao iniciar. Tirar se não houver banco.]

## Pastas

```
app/
  routes.ts       mapa de rotas
  routes/         páginas
  components/     peças de tela
  lib/            regras, textos e dados
db/migrations/    NNN_nome.sql
docs/             esta pasta
```

## Rotas

| Endereço | Página |
|---|---|

## Variáveis de ambiente

Só os nomes. Os valores ficam no servidor.

| Variável | Uso |
|---|---|
| `VITE_SITE_URL` | Endereço do site, usado na montagem |
| `MIDIAKEST_URL`, `MIDIAKEST_CHAVE` | Ligação com o painel da agência (só site cuidado) |

## Serviços de fora

| Serviço | Para quê | De quem é a conta |
|---|---|---|
