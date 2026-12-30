# Equipe: quem vê e faz o quê

Pedido do dono em 2026-12-19: dividir os acessos entre desenvolvimento, financeiro, atendimento e clientes, com uma ou mais funções por
pessoa, ou acessos específicos. O cliente fala com a agência só pelo site, sem WhatsApp.

## Funções

| Função | Vê e faz | Não vê |
|---|---|---|
| Desenvolvimento | Pedidos, situação, projeto, prévia e sites | Valores, orçamento, e-mail e telefone do cliente; lê os recados, mas não responde |
| Financeiro | Pedidos, propostas, cobranças e mensalidades | Arquivos do projeto, recados (só leitura), pedidos de ajuda |
| Atendimento | Pedidos, recados, pedidos de ajuda, links de acesso e senha dos clientes | Valores, cobranças |
| Marketing | Só Redes: gerar os posts do Instagram | Pedidos, clientes e valores |
| Administração | Tudo, inclusive a equipe | |
| Cliente | Só a área dele, em `/cliente`, com outra conta e outra sessão | O painel |

- O total de uma pessoa é a soma das funções com os acessos avulsos. Códigos em `app/lib/acessos.ts`: ficam no banco, não mudar.
- Assistente, Preços, Ajustes e Apagar registros não vêm em nenhuma função além de Administração. Ajustes tem a chave Pix que recebe o dinheiro.
- **Cuidar da equipe** não é um acesso avulso: só administradores, para ninguém aumentar os próprios acessos. Um administrador não muda o próprio cadastro.
- **Conta principal**: nasce das variáveis `ADMIN_EMAIL` e `ADMIN_PASSWORD_HASH`. Quando o dono muda o e-mail ou a senha em `/admin/conta`, passa a valer o que ele criou (`configuracoes`, chave `acesso_principal`, só o hash), e o acesso das variáveis deixa de entrar. Não pode ser bloqueada pelo painel.
- **O dono esqueceu a senha:** apagar a linha `acesso_principal` da tabela `configuracoes`. Volta a valer o acesso das variáveis, e ele cria outra senha em Conta.

## Como funciona

1. `/admin/equipe`: nome, e-mail, funções. O painel mostra um convite (3 dias, uma vez), que o administrador envia. A pessoa cria a própria senha.
2. Toda página e toda ação chama `exigir(request, "<acesso>")` (`app/lib/auth.server.ts`). Esconder o botão é só conforto: quem barra é o servidor.
3. Os acessos são lidos do banco a cada página: mudar, bloquear ou apagar vale na hora.
4. O que a pessoa não pode ver não é enviado ao navegador dela (`loader` de `admin/detalhe.tsx`).
5. Sem o acesso Pagamentos, ninguém leva o pedido para uma etapa que ainda não foi paga nem envia a prévia antes do termo e da 1ª parcela (`faltaPagar`).
6. O cliente vê o primeiro nome de quem respondeu. A equipe vê o nome completo.
7. **O que a equipe fez**: propostas, pagamentos, sites, situações e acessos ficam registrados por 1 ano, com o nome da pessoa.

**Tela ou ação nova:** comece por `exigir` com o acesso certo, registre com `anotar` se mexer em dinheiro, site, acesso ou apagar algo, e inclua na
lista do teste `scripts/equipe.test.ts`.

## Responsável, pedidos de ajuda passados e duas etapas

- **Responsável** (`briefings.responsavel`, 0 é a conta principal): o pedido aparece em "Esperando você" só para ele. Sem responsável, aparece para quem tem a função da etapa.
- **Pedido de ajuda passado**: quem recebe abre só aquele, mesmo sem o acesso Ajuda e sem ver o e-mail. Ao passar adiante, deixa de ver.
- **Nota interna**: fica em `chamado_notas`, separada das mensagens. Nenhuma leitura do cliente passa por essa tabela.
- **Confirmação em duas etapas** (`app/lib/duasetapas.server.ts`): cada um liga em Conta, com aplicativo autenticador e 8 códigos de emergência. O administrador desliga a de quem perdeu o celular
  e pode exigir de todos: quem não ligou só abre a Conta. O segredo é cifrado com o `SESSION_SECRET`: trocar essa variável obriga todos a ligar de novo.
- **Conta principal sem celular e sem códigos**: apagar a linha `2e_principal` da tabela `configuracoes`, direto no servidor.

## Ainda não tem

- Avisos por e-mail para cada pessoa: os e-mails vão para `BRIEFING_PARA` e dependem do e-mail da agência. Os avisos no aparelho já são por pessoa.
