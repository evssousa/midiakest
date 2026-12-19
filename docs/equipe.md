# Equipe: quem vê e faz o quê

Pedido do dono em 2026-12-19: dividir os acessos entre desenvolvimento, financeiro, atendimento e clientes, com uma ou mais funções por
pessoa, ou acessos específicos. O cliente fala com a agência só pelo site, sem WhatsApp.

## Funções

| Função | Vê e faz | Não vê |
|---|---|---|
| Desenvolvimento | Pedidos, situação, prompt, protótipo e sites | Valores, orçamento, e-mail e telefone do cliente; lê os recados, mas não responde |
| Financeiro | Pedidos, propostas, cobranças e mensalidades | Prompt, recados (só leitura), chamados |
| Atendimento | Pedidos, recados, chamados, links de acesso e senha dos clientes | Valores, cobranças |
| Administração | Tudo, inclusive a equipe | |
| Cliente | Só a área dele, em `/cliente`, com outra conta e outra sessão | O painel |

- O total de uma pessoa é a soma das funções com os acessos avulsos. Códigos em `app/lib/acessos.ts`: ficam no banco, não mudar.
- Assistente, Preços, Ajustes e Apagar registros não vêm em nenhuma função além de Administração. Ajustes tem a chave Pix que recebe o dinheiro.
- **Cuidar da equipe** não é um acesso avulso: só administradores, para ninguém aumentar os próprios acessos. Um administrador não muda o próprio cadastro.
- **Conta principal**: a das variáveis `ADMIN_EMAIL` e `ADMIN_PASSWORD_HASH`. Não fica no banco e não pode ser bloqueada pelo painel.

## Como funciona

1. `/admin/equipe`: nome, e-mail, funções. O painel mostra um convite (3 dias, uma vez), que o administrador envia. A pessoa cria a própria senha.
2. Toda página e toda ação chama `exigir(request, "<acesso>")` (`app/lib/auth.server.ts`). Esconder o botão é só conforto: quem barra é o servidor.
3. Os acessos são lidos do banco a cada página: mudar, bloquear ou apagar vale na hora.
4. O que a pessoa não pode ver não é enviado ao navegador dela (`loader` de `admin/detalhe.tsx`).
5. Sem o Financeiro, ninguém leva o pedido para uma etapa que ainda não foi paga nem envia protótipo antes do termo e da 1ª parcela (`faltaPagar`).
6. O cliente vê o primeiro nome de quem respondeu. A equipe vê o nome completo.
7. **O que a equipe fez**: propostas, pagamentos, sites, situações e acessos ficam registrados por 1 ano, com o nome da pessoa.

**Tela ou ação nova:** comece por `exigir` com o acesso certo, registre com `anotar` se mexer em dinheiro, site, acesso ou apagar algo, e inclua na
lista do teste `scripts/equipe.test.ts`.

## Ainda não tem

- Responsável por pedido: hoje, quem tem a função vê todos. Ver [ideias.md](ideias.md).
- Avisos por e-mail para cada pessoa: hoje todos vão para `BRIEFING_PARA`, e dependem do e-mail da agência.
- Confirmação em duas etapas.
