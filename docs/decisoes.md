# Decisões

| Data | Decisão | Por quê |
|---|---|---|
| 2026-12-18 | Dois formatos: **site entregue** (valor único, hospedagem do cliente) e **site cuidado** (entrada + mensalidade, na nossa VPS, com suporte) | Definição do dono |
| 2026-12-18 | Cores e logo herdadas do eversonsousa: verde, preto e branco | Pedido do dono |
| 2026-12-18 | Sem preços no site por enquanto (campo `preco` em `site.ts` pronto) | O dono não informou valores e os antigos se contradizem |
| 2026-12-18 | Briefing único com perguntas que mudam conforme o tipo, no lugar dos 2 formulários antigos | Menos perguntas por pessoa; pedido de senha de hospedagem foi retirado por segurança |
| 2026-12-18 | Portfólio separa "projeto próprio" de "para cliente" | Ser honesto com quem contrata |
| 2026-12-18 | Sem cookies nem Pixel nesta versão | Entram junto com o aviso de consentimento |
| 2026-12-18 | Só local por enquanto; domínio e preços ainda não definidos; contatos do site são de exemplo | Decisão do dono |
| 2026-12-18 | Portfólio aprovado: os sites já desenvolvidos e os dos clientes antigos | Decisão do dono |
| 2026-12-18 | Confirmado: domínio no nome do cliente; suporte e cópias de segurança incluídos na mensalidade | Decisão do dono |
| 2026-12-18 | Endereço provisório na VPS por script, sem GitHub nem Coolify, com noindex | O dono quer acessar de qualquer lugar antes de ter domínio |
| 2026-12-18 | Redesenho com cenas de rolagem, logo em 3D e fonte Host Grotesk | O dono gostou da proposta, mas pediu mais beleza e animação (nível awwwards) e não gostou da fonte |
| 2026-12-18 | Imagem da Yone Jalecos trocada pela do site novo, também feito pela agência | Pedido do dono. A loja está em recesso até 04/01; a captura usa a página arquivada em 02/2025 com os estilos e fotos do próprio site |
| 2026-12-18 | Galeria e fecho medidos pela altura da tela (`svh`), não só pela largura; em tela baixa a galeria esconde a descrição dos projetos | O dono viu o título colado em cima e o fecho grande demais: em notebook, a barra do navegador deixa só 640 a 730 px |
| 2026-12-18 | Plano da área do cliente aprovado; etapa 1 feita; simulação de preço visível para todos, sem pedir e-mail | Decisão do dono: o cliente já chega sabendo a faixa de valor |
| 2026-12-18 | Simulação é conta fixa; recurso sem preço ou complexo fica fora da conta e o valor vira "a partir de" | Nunca prometer um valor que a agência não definiu |
| 2026-12-18 | A conta do cliente nasce de um link de uso único, e não da confirmação do e-mail | Ainda não há e-mail da agência; assim ninguém vê um pedido só por digitar o e-mail de outra pessoa |
| 2026-12-18 | Saiu o modo arquivo (`data/briefings.json`): tudo no MariaDB | Contas, recados e chamados dependem de relações entre tabelas; manter dois modos esconderia erros |
| 2026-12-18 | Parcelas de 50% para começar e 50% na aprovação do protótipo | Decisão do dono. No site cuidado, a divisão vale para a entrada |
| 2026-12-18 | (reserva desde 2026-12-19, vale sem o Mercado Pago) Pix gerado pelo próprio site, com baixa manual; sem provedor por enquanto | O provedor ainda não foi escolhido. Não tem custo nem cadastro, e a confirmação automática entra depois sem refazer as telas |
| 2026-12-18 | (substituída em 2026-12-19) O modelo de contrato traz trechos `[DEFINIR]` que bloqueiam a assinatura | Multa, cancelamento e direitos sobre o projeto são escolhas do dono e precisam de advogado: o site não inventa |
| 2026-12-18 | Assinar exige a senha, e o site recusa se o texto mudou depois que a página abriu | A prova precisa ser do texto que a pessoa leu |
| 2026-12-19 | Mensalidade atrasada: até 5 dias corridos depois do vencimento para pagar; sem isso, o site sai do ar | Decisão do dono (substitui a de 18/12, "a agência decide caso a caso"). O site sai sozinho (ver `ecossistema.md`). O número fica em `DIAS_TOLERANCIA` (`app/lib/financeiro.ts`) |
| 2026-12-19 | Multa única de 2% na mensalidade atrasada, a partir do dia seguinte ao vencimento, sem juros | O dono pediu uma multa pequena; 2% é o teto do Código de Defesa do Consumidor (art. 52, § 1º). Fica em `MULTA` (`app/lib/financeiro.ts`) e já entra no Pix. Quem avisou que pagou em dia não paga multa pela demora da conferência |
| 2026-12-19 | Depois do pagamento, o site volta ao ar em até 24 horas | Decisão do dono (`HORAS_VOLTA`) |
| 2026-12-19 | Parcela atrasada pausa o prazo do projeto, que volta a contar de onde parou; sem multa | Decisão do dono. O site só é publicado ou entregue depois da 2ª parcela |
| 2026-12-19 | Em vez de contrato, um termo de trabalho curto, em linguagem simples, que o cliente assina | Decisão do dono. No código e no banco o nome continua `contrato`. Para o advogado, um termo assinado também cria obrigações para os dois lados |
| 2026-12-19 | A agência não emite notas fiscais | Decisão do dono; é o que o assistente responde |
| 2026-12-18 | Assistente com Gemini na cota grátis, com chave de um projeto próprio | Decisão do dono (cota grátis). Chave separada para não gastar a cota dos robôs de notícias dos outros sites |
| 2026-12-18 | A conversa com a IA não leva dados de pedidos nem de contas, e o site avisa antes | Na cota grátis o Google pode ler e usar as mensagens |
| 2026-12-18 | Valor ou prazo que não esteja no texto de ajuda nunca aparece, mesmo que a IA escreva | O assistente não pode prometer pela agência |
| 2026-12-18 | Sem chave ou sem cota, o assistente usa as respostas prontas | O atendimento não depende da IA |
| 2026-12-18 | Saiu o WhatsApp da agência; quem não tem conta conversa por um endereço secreto no site | Pedido do dono: tudo dentro do site. O telefone do cliente continua no briefing, e o painel ainda abre o WhatsApp dele se a agência quiser |
| 2026-12-19 | O site do cliente pergunta ao painel se pode ficar no ar; o painel não manda no servidor | Se o painel cair, nenhum site cai junto, e não é preciso guardar no site uma chave que controla todos os outros. Vale para site cuidado; o site entregue é do cliente e não tem controle |
| 2026-12-19 | Página neutra no site fora do ar, sem falar em pagamento | Cobrança não pode expor o cliente (Código de Defesa do Consumidor, art. 42). O motivo aparece só para ele |
| 2026-12-19 | Pagamento pelo Mercado Pago, na mesma conta do respawnou e do animeprofile, com aplicação própria | Pedido do dono. A baixa só acontece depois de consultar o pagamento na API |
| 2026-12-19 | Ao concluir um site cuidado, a mensalidade da proposta liga sozinha e a primeira vence um mês depois | Pedido do dono: automatizar ao máximo. Dá para mudar o dia ou parar em Contratação |
| 2026-12-19 | Prompt e projetos dos clientes seguem o padrão dos nossos sites: `docs/` primeiro e fases com OK | Pedido do dono. Os modelos ficam em `modelos/` |
| 2026-12-19 | (proposta, o dono ainda decide) Designs de base só depois de 3 projetos entregues, começando pelas funções que se repetem | Visual pronto deixaria os clientes parecidos |
| 2026-12-19 | RaiaFi sai do portfólio; o prompt passa a citar os docs do vibecoin no lugar dos dele | Projeto abandonado e excluído pelo dono |
| 2026-12-19 | Acessos por função (desenvolvimento, financeiro, atendimento, administração), que se somam, mais acessos avulsos | Pedido do dono. Cada pessoa vê só o que precisa, o que também protege os dados do cliente (LGPD) |
| 2026-12-19 | Só administradores cuidam da equipe, e a conta principal fica fora do banco | Ninguém aumenta os próprios acessos nem tranca o dono do lado de fora |
| 2026-12-19 | Sem WhatsApp com o cliente: saiu o botão do pedido, a pergunta de horário e a obrigação do telefone no briefing | Decisão do dono: todo o atendimento é pelo site. O telefone ficou opcional, para uma urgência |
| 2026-12-19 | Mercado Pago fica para depois da divisão de acessos | Decisão do dono. Até lá, Pix com confirmação manual |
| 2026-12-19 | Fazer todas as 16 ideias da lista | Decisão do dono |
| 2026-12-19 | Aviso pelo próprio navegador, sem aplicativo nem serviço pago | Sem WhatsApp e sem e-mail, é o único jeito de o cliente saber na hora. No iPhone só funciona com o site na tela de início: regra da Apple |
| 2026-12-19 | Arquivos dentro do banco, com limite por conversa | Entram na mesma cópia de segurança e não dependem de uma pasta no servidor. Rever se o banco passar de alguns GB |
| 2026-12-19 | Visitante sem conta não envia nem recebe arquivos | Não sabemos quem é, e o endereço da conversa pode ser repassado |
| 2026-12-19 | Comentário no protótipo por uma linha de código nele, e não por captura de tela | O cliente comenta no site de verdade, em qualquer página e no celular |
| 2026-12-19 | A conferência da entrega vale para todos, inclusive a conta principal | É para proteger o cliente de um esquecimento, não para controlar pessoas |
| 2026-12-19 | Extras e indicação começam vazios e desligados | Os valores são do dono |
| 2026-12-19 | Depoimento só aparece com autorização do cliente e publicação da agência, e sai quando ele mudar de ideia | LGPD, e nenhum depoimento inventado |
| 2026-12-19 | O relatório conta aberturas de página, sem identificar ninguém | Não exige aviso de cookies no site do cliente |
| 2026-12-19 | Mudança da chave Pix por um funcionário mostra um alerta que só a conta principal dispensa | É o ponto por onde o dinheiro poderia ser desviado |
| 2026-12-19 | Site que já existia entra por "Adicionar um site que já existe" (Sites), como pedido Concluído marcado com `existente` na origem | Animeprofile, Respawnou, Vibecoin e CriaSite são nossos e nunca passaram por briefing. Ficam fora de "De onde vêm os pedidos", para não falsear o resultado dos anúncios |
| 2026-12-19 | Os 4 sites próprios ficam na conta de cliente do dono, sem mensalidade, com os repositórios em `evssousa` | Sem mensalidade, nenhum sai do ar sozinho. O painel reconhece a chave, não o repositório |
| 2026-12-20 | Indicação em porcentagem do valor cheio do desenvolvimento, com teto: 10% de desconto para o indicado e 10% de crédito para quem indicou, até R$ 300 cada | Decisão do dono: valor fixo pesava demais em projeto pequeno. O desconto sai sozinho da proposta (`propostas.desconto`); a mensalidade fica fora da conta |
| 2026-12-20 | Extras com preço fixo: página a mais R$ 250, seção nova R$ 120, textos R$ 150 por página, página de campanha R$ 400, perfil no Google R$ 150, e-mail com o domínio R$ 150, logotipo simples R$ 600 | Aprovado pelo dono a partir da sugestão (referência de R$ 80 por hora e preços de mercado). Rever quando os preços dos projetos forem definidos |
| 2026-12-20 | 10 respostas prontas aprovadas pelo dono (as 4 iniciais revisadas e 6 novas: proposta, protótipo, ajustes, site publicado, lembrete de pagamento, pedido fora do combinado) | Cobrem os momentos que mais se repetem. Sem prometer prazo nem valor |
| 2026-12-21 | Portfólio sem os rótulos "projeto próprio" e "para cliente": só o tipo do projeto (substitui a separação de 2026-12-18) | Pedido do dono |
| 2026-12-21 | Sem o serviço "Suporte e manutenção" para quem já tem site; saiu do site, do briefing, dos preços, do assistente e do prompt | Decisão do dono: não cuidamos de site que não fizemos. O suporte dos sites feitos pela agência continua (site cuidado, ou à parte no site entregue). Quem já tem site pode pedir um novo |
| 2026-12-21 | Site sem citar a cidade da agência: atendimento pela internet, para todo o Brasil | Pedido do dono |
| 2026-12-21 | Em `/admin/precos` entraram os valores já aprovados nos extras: página a mais R$ 250, logo R$ 600 e textos R$ 150 (marcado como análise, porque é por página). Simulação desligada | Pedido do dono. O valor de cada tipo de projeto nunca foi combinado e segue vazio |
| 2026-12-21 | Valores iniciais por tipo (projeto / mês no site cuidado): landing R$ 800 / 80, institucional R$ 1.500 / 100, portal R$ 2.500 / 150, loja R$ 3.000 / 180, sistema a partir de R$ 4.000 / 200; 5 páginas incluídas. Simulação desligada | Aprovado pelo dono como ponto de partida, a partir da sugestão (referência de R$ 80 por hora). Ele ajusta em `/admin/precos`: o que vale é o que está lá |
| 2026-12-21 | Valores iniciais dos 22 recursos e das faixas de produtos da loja em `/admin/precos`. WhatsApp, formulário e mapa incluídos; integração, IA, textos e cadastro de produtos em análise; mais de 500 produtos vai para a proposta. Simulação desligada | Aprovado pelo dono a partir da sugestão (R$ 80 por hora). O que vale é o que está na tela |
| 2026-12-21 | "Desativar" em `/admin/precos`, ao lado de Análise. Recurso sai do briefing e da simulação; tipo de projeto sai também das listas de serviços, do mapa do site e do assistente. Pelo menos um tipo fica ativado | Pedido do dono: há serviços que não serão feitos logo de início. O preço fica guardado e pedidos antigos não mudam |
| 2026-12-21 | Entrada do site cuidado em 50% do valor do projeto (era 100%) | Decisão do dono: o site cuidado precisa ser mais barato para começar, porque tem mensalidade; o entregue custa mais por não ter valor recorrente |
| 2026-12-21 | Levar um site cuidado: paga a diferença entre o valor como site entregue e o que já pagou (duas parcelas e mensalidades). Encerrar sem levar não tem diferença. Multas e extras não contam na soma; o desconto de indicação vale também no valor do site entregue | Decisão do dono: protege da saída cedo, com a entrada em 50%, sem prender o cliente. O valor vai em cada proposta (`propostas.valor_entregue`) e no termo (bloco `LEVAR`) |
| 2026-12-21 | Simulação de preço só dentro do briefing. Saiu do menu, do rodapé, dos planos e do mapa do site; `/simular` virou prévia da agência e leva o visitante ao briefing | Pedido do dono (muda a decisão de 2026-12-18, de preço simulado aberto a todos) |
| 2026-12-21 | A simulação do briefing mostra sempre os dois formatos, mesmo com um já escolhido | Pedido do dono: o cliente compara antes de decidir |
| 2026-12-21 | O pedido (cliente e painel) também mostra os dois formatos. A simulação detalha cada parcela, quando ela é paga, a mensalidade e "Como esse valor é calculado" | Pedido do dono: deixar claro como o valor e as parcelas são formados |
| 2026-12-21 | O cliente não vê preço durante o briefing. No fim, a tela "Calculando o orçamento" mostra a soma exata (acabou a faixa e a "folga" em Preços) e ele pode alterar as respostas e recalcular antes de enviar. O cálculo saiu do navegador | Pedido do dono (muda a decisão do mesmo dia, de simulação ao lado do briefing). No servidor, a tabela não aparece no código da página |
| 2026-12-21 | O orçamento e o pedido mostram só o formato escolhido no briefing. Quem não escolheu vê os dois | Pedido do dono (muda a decisão do mesmo dia, de mostrar sempre os dois) |
| 2026-12-22 | Agência em nome de pessoa física (CPF, sem CNPJ) e sem nota fiscal. Preços ficam como foram cadastrados em 21/12. Mercado Pago fica para depois. O e-mail da agência só vem com o domínio | Decisões do dono |
| 2026-12-22 | Cada pagamento confirmado gera um recibo (nome e CPF da agência, cliente, valor por extenso, forma e data), na área do cliente e no painel. Os clientes, por enquanto, são pessoas físicas, mesmo quando o site é para o negócio delas | Decisão do dono: trabalhar com CPF, sem nota fiscal. Com cliente pessoa física, o imposto vai no carnê-leão do dono |
