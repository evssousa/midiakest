# Documentação da Mídia Kest

Site da agência (midiakest.com.br): fazer o visitante contar o que precisa pelo briefing, e cuidar do pedido até a entrega. **Leia só
este arquivo ao começar:** ele diz o que falta. Como cada parte funciona está em [como-funciona.md](como-funciona.md), o que já foi feito
em [historico.md](historico.md) (só consulta) e o porquê das escolhas em [decisoes.md](decisoes.md).

## Status

**Versão 1: 7 de 13 metas prontas.** A previsão de 10/01/2027 para receber clientes será revista depois da revisão dos painéis. Os 27 modelos estão prontos, com
os cinco portais e as cinco lojas. São seis sistemas: Mercado, CRM, Escola, Restaurante, Oficina e Pousada. Cada um tem o seu próprio formato de tela.

| Meta da versão 1 | Status |
|---|---|
| Site, briefing e orçamento no fim | ✅ |
| Área do cliente: proposta, termo, cobrança, protótipo e ajuda | ✅ |
| Painel da agência, com equipe e sites dos clientes | ✅ |
| Base Kest com 4 modelos e os primeiros sistemas, ensaiada com um pedido completo | ✅ |
| Página `/modelos`, para o cliente ver os modelos | ✅ |
| 10 modelos de landing e institucional | ✅ |
| 15 modelos de portal, loja e sistema, com as peças de que precisam | ✅ 16 prontos |
| Área do cliente e painéis revisados, fáceis para leigo e aprovados pelo dono | ⏳ 1ª fase |
| Pagamento testado com dinheiro de verdade | ⏳ dono |
| Um site da Base Kest publicado pelo Coolify | ⏳ 2ª fase |
| E-mail da agência, com avisos e recuperação de senha | ⏳ dono cria |
| Site no Search Console | ⏳ |
| Instagram com perfil e os 9 primeiros posts | ⏳ 3ª fase, por último |

Legenda: ✅ feito · 🔄 em andamento · ⏳ falta

## Próximos passos

Ordem decidida pelo dono em 29/12/2026: **1º** o ambiente pronto, funcionando e fácil de usar, principalmente para o cliente; **2º** os
sites dos clientes indo ao ar; **3º** o Instagram. Não começar uma fase antes de o dono aprovar a anterior.

1. Painel que o cliente usa no próprio site (Base Kest): pronto e aprovado pelo dono em 29/12 (base 0.15.0).
2. Painel da agência (`/admin`): as seis mudanças foram feitas em 29/12 ([revisao-painel-da-agencia.md](revisao-painel-da-agencia.md)). Falta o dono usar e aprovar; com isso a 1ª fase fecha. O texto de ajuda se completa em `/admin/assistente`, no botão Responder de cada pergunta (P)
3. Acompanhar o teste de R$ 1 do Mercado Pago ([ecossistema.md](ecossistema.md)) (P)
4. Pôr o e-mail da agência no site (`SITE.email`) e ligar o envio, depois que o dono criar a caixa; cadastrar no Search Console (P)
5. **Só na 2ª fase:** publicar um site da Base Kest pelo Coolify, depois que o dono liberar o acesso (M)
6. **Só na 3ª fase:** pôr o @ do Instagram no site e publicar os primeiros posts (P)

## Pendências suas

- **Usar e aprovar:** o painel da agência novo, no celular e no computador ([o que mudou](revisao-painel-da-agencia.md)).
- **Assistente:** responder as perguntas sem resposta em `/admin/assistente`.
- **Olhar e responder:** os preços de "Mesas, comandas e cozinha", "Carros, orçamento e conserto" e "Quartos, reservas e hóspedes" no briefing; o Mercado, o CRM, a Escola, o Restaurante, a Oficina e a Pousada prontos, em `/modelos`; se a página de modelos deve explicar a diferença entre site institucional e portal; as cinco lojas e os cinco portais prontos, em `/modelos`, de preferência também no celular; em `/modelos/landing-corda`, no celular, ligar o som e passar o dedo nas cordas.
- **GitHub:** apagar o repositório `clinica-ensaio-teste` da organização (Settings, no fim da página, "Delete this repository"), o único resto do ensaio. Só na 2ª fase: dar ao Coolify acesso à organização `midiakest` no GitHub, para os sites de clientes publicarem a cada push.
- **Teste de R$ 1:** num pedido seu, criar uma cobrança avulsa de R$ 1 em Proposta e pagamentos, pagar por Pix pela área do cliente, avisar e depois devolver pelo app do Mercado Pago.
- **Segurança:** religar a confirmação em duas etapas em `/admin/conta`; em 23/12 o painel entrou só com a senha.
- **E-mail e Instagram, por último:** criar o e-mail no domínio `midiakest.com.br` e dizer o endereço; criar o perfil, passar o @ e publicar os 9 posts salvos em `/admin/redes`, na ordem de [instagram-primeiros-posts.md](instagram-primeiros-posts.md).

## Depois da versão 1

Congelado: só entra em Próximos passos quando as 13 metas estiverem prontas, ou se o dono trocar por algo da lista acima.

- Posts patrocinados e Pixel da Meta (exige aviso de cookies).
- Ajustes no gerador de posts, conforme o uso.

**Com data:** depois de 04/01, quando a Yone Jalecos voltar do recesso, conferir se a captura do portfólio ainda é igual ao site.

**No primeiro projeto de cliente:** protótipo com `PROTOTIPO=1` (Base Kest) ou com a linha do `revisar.js`. Se for site cuidado, ligar ao
painel, testar tirar e colocar no ar e ver se as visitas contam.

**Antes de cada push:** o repositório é público. Conferir que não vai senha nem dado de cliente. O ramo local `historico-local` não sobe.

## Documentos

**Uso no dia a dia:** [como funciona](como-funciona.md) · [design](design.md) · [ecossistema](ecossistema.md) · [equipe](equipe.md) ·
[protótipo](prototipo.md) · [deploy na VPS](deploy-vps.md) · [o que todo projeto de cliente copia](../modelos/README.md)

**Ligados ao que falta:** [base de sites](plano-base-de-sites.md) · [primeiros posts](instagram-primeiros-posts.md) · [revisão da área do cliente](revisao-area-do-cliente.md) · [revisão do painel da agência](revisao-painel-da-agencia.md)

**Já executados (consulta):** [área do cliente](plano-area-do-cliente.md) · [gerador de posts](plano-instagram.md) · [ideias](ideias.md)

## Como atualizar este arquivo

- **Terminou uma tarefa:** apague a linha de Próximos passos, marque a meta no Status e escreva 1 ou 2 linhas no topo de
  [historico.md](historico.md). Não deixe tarefa pronta, nem relato do que foi feito, em Próximos passos.
- **Ideia nova:** vai para "Depois da versão 1", em uma linha. Não vira próximo passo nem plano enquanto a versão 1 não fechar.
- **Erro no ar ou pedido urgente do dono:** pode passar na frente.
- **Pendências suas:** só o que depende do dono e ainda vale. Pergunta com resposta recomendada segue a recomendada e não vira pendência.
- **Limites:** até 8 próximos passos, até 6 pendências, uma ou duas linhas cada. Detalhe vai no documento da área.
