# Plano: Base Kest (layouts e sistemas prontos)

**Pedido do dono (2026-12-22):** ter pré-criado cada sistema que o cliente pode marcar no briefing e um layout padrão de cada tipo de site.
Cliente novo: parte do layout padrão e dos sistemas prontos, e o visual dele é criado em cima. Como temas e plugins no WordPress.

> **Situação:** aprovado pelo dono em 2026-12-22, com as 3 decisões do fim. Fase 1 pronta em 2026-12-23 no repositório privado `midiakest/midiakest-base` (pasta `../midiakest-base`, status no `docs/README.md` dele). Ensaio completo feito no mesmo dia. Pedido do dono, também em 2026-12-23: pelo menos 5 modelos de cada tipo de site e de sistema; lista e ordem em `docs/modelos.md` de lá. Substitui a recomendação anterior de esperar 3 projetos entregues ([ecossistema.md](ecossistema.md)).

## As peças

| Peça | No WordPress seria | O que é |
|---|---|---|
| **Base** | O próprio WordPress | Servidor, banco, painel, login da equipe, SEO, privacidade, avisos, publicação. Igual em todo site |
| **Layout** | Tema | Um por tipo: landing, institucional, loja, sistema, portal. Páginas montadas com blocos e dados de exemplo |
| **Sistema** | Plugin | Um por recurso do briefing. Tela do visitante, tela do painel, tabelas e testes |
| **Visual** | Personalização do tema | Arquivo único com cores, fontes, cantos e espaços do cliente. Layout e sistemas leem dele |

## Regras de construção

1. **Copiar, não depender.** Cada site leva a própria cópia dos sistemas, com a versão anotada em `kest.json`. Um erro novo na biblioteca não derruba site de cliente.
2. **Mesmo código do briefing.** O nome da pasta é o `v` de `app/lib/recursos.ts` (`agendamento`, `frete`). É o que liga o pedido à peça.
3. **Sistema não tem cor própria.** Só usa as variáveis do visual. Assim nasce com a cara do cliente.
4. **Layout padrão não vai ao ar como está.** É ponto de partida: antes do protótipo mudam as cores, a fonte, a abertura e a ordem dos blocos. Dois clientes não ficam com o mesmo site.
5. **Um sistema não mexe no outro.** Tabelas com prefixo próprio (`agd_`, `cup_`). O que ele precisa de outro fica escrito em `precisa`.
6. **Repositório privado** (`midiakest-base`). O `midiakest` é público, a biblioteca é o que a agência vende.

## Como fica por dentro

```
midiakest-base/
  base/                 servidor, painel, login, SEO, banco
  layouts/loja/         paginas/ blocos/ visual.css exemplo/ README.md
  sistemas/agendamento/
    sistema.json        código, nome, versão, precisa, tipos de site, variáveis de ambiente
    config.padrao.ts    o que muda por cliente; no site vira kest/config/agendamento.ts, fora da pasta do sistema
    encaixes.ts         pontos em que o complemento de um cliente pode entrar
    site/ painel/ servidor/ db/ testes/
    README.md           o que faz, como ligar, o que ajustar, limites
    MUDANCAS.md         o que mudou em cada versão
  scripts/              novo-site, adicionar, atualizar, conferir
  vitrine/              site de demonstração com tudo ligado
```

## Como o desenvolvedor usa

### Cliente novo

1. No pedido, o painel mostra o que está pronto ("5 de 6 sistemas prontos, falta Agendamento") e baixa o `pedido.json`, sem dados de contato.
2. `npm run novo-site -- pedido.json`: cria a pasta do cliente com a base, o layout do tipo, os sistemas marcados, `docs/` e `kest.json`.
3. O site abre no computador já funcionando, com dados de exemplo.
4. Criar o visual do cliente: `visual.css`, abertura, blocos e textos.
5. Ajustar a configuração de cada sistema em `kest/config/`.
6. `npm run conferir`: aponta texto de exemplo esquecido, variável faltando, teste quebrado e visual ainda igual ao padrão.
7. Protótipo, como já é hoje.

### Sistema em site que já existe

- `npm run adicionar -- agendamento ../cliente`: copia o sistema e o que ele precisa, e cria as tabelas.
- `npm run atualizar -- agendamento ../cliente`: mostra o que mudou e o que o cliente tem de diferente. O desenvolvedor aprova.

### Atualizar sem quebrar os sites antigos

O site antigo continua na versão dele até alguém aprovar a troca. O que torna a troca segura:

- **A pasta do sistema não é editada no site do cliente.** O que é do cliente fica fora: `kest/config/` e `visual.css`. Atualizar troca só a pasta do sistema.
- **Precisou editar mesmo assim?** O `atualizar` compara com a versão original, percebe e mostra as diferenças para juntar à mão. Nunca passa por cima.
- **Banco:** a atualização só acrescenta tabelas e colunas. Apagar ou renomear, só em versão grande. Cópia de segurança antes.

| Versão | Exemplo | Site cuidado | Site entregue |
|---|---|---|---|
| Correção, 1.0.**1** | Botão não abria em um celular | Recebe | Dentro da garantia de 90 dias, se for falha; depois, à parte |
| Novidade, 1.**1**.0 | Horário de atendimento no botão | Só se fizer sentido para o cliente; pode ser vendida como extra | À parte |
| Grande, **2**.0.0 | Mudou a configuração ou o banco | Um por um, com instruções em `MUDANCAS.md` | À parte |

Falha de segurança: todos os cuidados na hora, e aviso a quem tem site entregue.

Ordem: vitrine → testes → um site → conferir → os outros. Cada site é atualizado em uma cópia de teste antes de ir ao ar; se der errado, volta a versão anterior.

### Pedido específico de um cliente

Fica só no projeto dele. Usar o primeiro nível que resolver:

| Nível | Quando | Onde fica | Atualizações |
|---|---|---|---|
| 1. **Ajuste** | O sistema já tem a opção | `kest/config/whatsapp.ts` | Normais |
| 2. **Complemento** | Função a mais, só dele | `kest/cliente/whatsapp/`, ligado nos encaixes do sistema | Normais; o teste do complemento avisa se algo deixou de encaixar |
| 3. **Sistema próprio** | O pedido muda o funcionamento por dentro | Cópia do sistema em `kest/cliente/`, com `"proprio": true` em `kest.json` | Param; correções entram à mão. Cobrar a manutenção |

- Cada sistema oferece **encaixes**: pontos em que o complemento entra (antes de abrir a conversa, depois do envio, um espaço na tela). Faltou um encaixe? Criar o encaixe, vazio, na biblioteca; o que vai nele fica no cliente.
- Também dá para trocar só a **tela** de um sistema pelo nível 2, mantendo o funcionamento.
- Fora do escopo da proposta: vira extra, com preço, antes de fazer.
- Exclusivo por padrão. A ideia só vira opção da biblioteca (desligada) se outros clientes pedirem, com o OK do dono, escrita de novo e sem nada do cliente original. Nunca, se a exclusividade foi combinada.

### Layout de cada cliente

O layout padrão é copiado **uma vez** e passa a ser do cliente. Diferente dos sistemas, não recebe atualização: senão mudaria a cara do site.

1. `novo-site` coloca o layout do tipo, com os blocos (abertura, serviços, depoimentos, perguntas, contato). Cada bloco tem 2 ou 3 variações.
2. Duas ou três direções visuais diferentes para o cliente, com o conteúdo dele (fase 1 do prompt de hoje).
3. Direção escolhida vai para `visual.css`: cores, fontes, cantos, espaços, movimento. Sistemas acompanham.
4. Escolher blocos, variações e ordem pelo objetivo do cliente.
5. **Criar do zero a abertura e pelo menos mais um bloco**, só daquele cliente. É o que dá identidade.
6. `conferir` recusa protótipo com a abertura ou o visual padrão.

Bloco bom e genérico pode virar variação na biblioteca, redesenhado. Vários modelos por tipo, cada um com a ideia de um ramo (decisão do dono em 2026-12-23).

### Criar um sistema novo

1. Existe em algum site nosso ou de cliente? Partir dele, sem marca, textos nem dados.
2. `npm run novo-sistema -- <código>` cria a pasta no padrão.
3. Fazer, ligar na vitrine e testar com o visual de 2 layouts diferentes.
4. Só fica **pronto** com: README, testes, tela no celular e no computador, painel, estados vazio e de erro, e nenhuma marca de cliente.
5. Cadastrar em `recursos.ts` e pôr o preço em `/admin/precos`. Aí aparece no briefing.

**Correção:** sempre na biblioteca primeiro; o painel mostra quais sites usam a versão antiga.

## O que temos hoje

O briefing oferece 22 recursos. Três são trabalho nosso, não sistema: logo, textos e cadastro de produtos. Sobram 19.

| Situação | Sistemas | De onde sai |
|---|---|---|
| **Já existe, falta separar** (7) | formulário, blog, busca, pagamento, login, avisos, assistente com IA | midiakest, respawnou, animeprofile, criasite, vibecoin |
| **Existe em parte** (3) | painel para editar, cobrança mensal, relatórios | respawnou (editor), midiakest (mensalidades), painel de visitas |
| **Do zero** (8) | WhatsApp, mapa, lista de e-mails, idiomas, agendamento, frete, cupons, avaliações | |
| **Caso a caso** (1) | integração com outro sistema | Só dá para deixar pronto o encaixe |

Fora da lista do briefing, mas necessário: o **núcleo da loja** (catálogo, carrinho, pedidos, estoque), do zero.
A base sai quase toda dos nossos sites: os 5 usam a mesma tecnologia.
A tabela veio de uma busca no código dos sites, não de uma revisão de cada um. Conferir na hora de separar.

## Ordem

| Fase | O que entra | O que passa a dar para vender rápido |
|---|---|---|
| 1 | Base, `novo-site`, visual, layouts landing e institucional, WhatsApp, formulário, mapa, lista de e-mails | Landing page e site institucional |
| 2 | Painel para editar, blog, busca, avisos, login, layout portal | Portal, blog, site que o cliente edita |
| 3 | Pagamento, núcleo da loja, frete, cupons, avaliações, layout loja | Loja virtual |
| 4 | Agendamento, cobrança mensal, relatórios, layout sistema | Sistema de agenda, clube, mensalidade |
| 5 | Idiomas, assistente com IA, encaixe de integrações | Extras |

O painel (peças prontas no pedido, `pedido.json`, versão por site) entra na fase 1, e o prompt de hoje passa a citar as peças (✅ 2026-12-23: `app/lib/pecas.ts`, lista em `app/lib/base-kest.json`, escrita pelo `publicar-lista` da biblioteca). A ordem muda se os briefings pedirem outra coisa.

## Referências

Odoo (módulos com nome, versão e dependências), Shopify (temas e aplicativos), Drupal (módulos e receitas de site), shadcn/ui (copia o código para o projeto) e Copier (atualiza projetos criados de um modelo, juntando as diferenças). Copier avaliado e descartado em 2026-12-23: uma versão só para o projeto inteiro, e aqui cada sistema tem a dele.

## Riscos

- **Direito sobre o código:** pela Lei do Software (9.609/98, art. 4º), sem combinar o contrário, o programa encomendado tende a ser de quem contratou. Resolvido em 2026-12-22 com o trecho "De quem é cada parte" no termo. Ele também promete não copiar visual nem função exclusiva: cumprir.
- **Site entregue em hospedagem comum:** muitas só aceitam arquivos prontos ou PHP. Landing e institucional precisam de uma versão em arquivos prontos; loja e sistema exigem hospedagem com Node.js.
- **Construir demais antes de vender:** por isso as fases, da mais simples e provável para a mais cara.

## Decisões do dono (2026-12-22)

1. Abrir para clientes com a **fase 1** pronta (landing page e site institucional). As outras seguem depois.
2. A vitrine é **pública**, a partir da fase 2.
3. O termo diz que a base é da agência, que marca, textos e dados são do cliente, e que o que é exclusivo não vai para outros.
