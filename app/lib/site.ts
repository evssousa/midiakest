// Configuração central do site: contato, serviços, planos, processo, dúvidas e portfólio.

export const SITE = {
  name: "Mídia Kest",
  tagline: "Agência de Sistemas Web",
  description:
    "Landing pages, sites institucionais, lojas virtuais e sistemas web sob medida. Preencha o briefing, receba a proposta e acompanhe o desenvolvimento.",
  url: (import.meta.env?.VITE_SITE_URL as string | undefined)?.replace(/\/$/, "") || "https://midiakest.com.br",
  // CONTATOS DE EXEMPLO: trocar pelos reais antes de publicar (o número não existe e o domínio ainda não foi comprado).
  email: "contato@midiakest.com.br",
  whatsapp: "5585900000000",
  whatsappLabel: "(85) 90000-0000",
  cidade: "Fortaleza, CE",
  /** Preencher quando a conta existir (ex.: "midiakest"): o link aparece sozinho no rodapé e no contato. */
  instagram: "" as string,
} as const;

export const absoluteUrl = (path: string) => `${SITE.url}${path.startsWith("/") ? path : `/${path}`}`;
export const whatsappUrl = (texto = "Olá! Vim pelo site da Mídia Kest e quero conversar sobre um projeto.") =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(texto)}`;

// ───────────── Serviços ─────────────

export type PreviewKind = "landing" | "institucional" | "loja" | "sistema" | "portal";
export type TipoId = PreviewKind | "suporte";

export const TIPO_LABEL: Record<TipoId, string> = {
  landing: "Landing page",
  institucional: "Site institucional",
  loja: "Loja virtual",
  sistema: "Sistema web",
  portal: "Blog ou portal",
  suporte: "Suporte e manutenção",
};

export interface Servico {
  slug: string;
  tipo: TipoId;
  resumo: string;
  titulo: string;
  intro: string;
  inclui: string[];
  para: string[];
  perguntas: { q: string; a: string }[];
}

export const SERVICOS: Servico[] = [
  {
    slug: "landing-page",
    tipo: "landing",
    resumo: "Uma página só, com um objetivo só: vender, agendar ou captar contatos. É a que recebe o clique do seu anúncio.",
    titulo: "Landing page para transformar clique em contato",
    intro: "Quem clica em um anúncio decide rápido se fica. A landing page responde na ordem certa: o que é, para quem serve, por que confiar e como contratar.",
    inclui: [
      "Estrutura de textos pensada para uma única ação",
      "Formulário ou botão que abre o seu WhatsApp",
      "Página leve, feita primeiro para o celular",
      "Instalação do Pixel da Meta e da tag do Google, se você anuncia",
    ],
    para: ["Quem anuncia no Instagram, no Facebook ou no Google", "Lançamento de curso, evento ou produto", "Serviço com agendamento ou orçamento"],
    perguntas: [
      { q: "Landing page substitui um site?", a: "Para uma campanha, sim. Se o cliente também precisa conhecer a empresa, ver vários serviços ou encontrar você no Google, o site institucional faz mais sentido. Dá para começar pela landing e crescer depois." },
      { q: "Vocês fazem os anúncios?", a: "O nosso trabalho é a página. Ela sai pronta para receber os anúncios, com a medição instalada." },
    ],
  },
  {
    slug: "site-institucional",
    tipo: "institucional",
    resumo: "O endereço oficial da sua empresa: quem é, o que faz, onde fica e como falar com você.",
    titulo: "Site institucional para a sua empresa ser encontrada",
    intro: "Antes de contratar, as pessoas pesquisam. O site institucional mostra seus serviços com clareza, passa confiança e deixa o contato a um toque.",
    inclui: [
      "Páginas de início, sobre, serviços e contato, ou as que você precisar",
      "Visual criado a partir da sua marca",
      "Títulos, descrições e mapa do site preparados para o Google",
      "Botão de WhatsApp, mapa e formulário de contato",
    ],
    para: ["Clínicas, escritórios e consultorias", "Prestadores de serviço e comércio local", "Empresas que só têm rede social"],
    perguntas: [
      { q: "Preciso ter os textos prontos?", a: "Não. No briefing você conta sobre a empresa com as suas palavras, e a gente organiza a partir disso. Se já tiver os textos, melhor ainda." },
      { q: "E se eu não tiver logo?", a: "Dá para começar com o nome da empresa bem aplicado. Conte no briefing como está a sua marca hoje." },
    ],
  },
  {
    slug: "loja-virtual",
    tipo: "loja",
    resumo: "Catálogo, carrinho, pagamento e frete no mesmo lugar, com um painel para você cuidar dos produtos e dos pedidos.",
    titulo: "Loja virtual para vender sem depender de mensagem",
    intro: "O cliente escolhe, paga e acompanha o pedido sozinho. Você cadastra produtos, controla o estoque e vê as vendas em um painel só.",
    inclui: [
      "Catálogo com categorias, busca e variações, como cor e tamanho",
      "Pagamento por Pix e cartão",
      "Cálculo de frete ou entrega própria",
      "Painel de produtos, estoque e pedidos",
    ],
    para: ["Lojas físicas que querem vender para fora", "Quem vende pelo Instagram e se perde nas mensagens", "Marcas com catálogo próprio"],
    perguntas: [
      { q: "Quem cadastra os produtos?", a: "Você cadastra pelo painel, no seu ritmo. Se preferir que a gente cadastre, informe a quantidade no briefing para entrar na proposta." },
      { q: "Existem taxas por venda?", a: "As taxas de Pix e cartão são do meio de pagamento que você escolher, com a conta no seu nome. O que for cobrado pela Mídia Kest está na proposta." },
    ],
  },
  {
    slug: "sistema-web",
    tipo: "sistema",
    resumo: "Uma ferramenta feita para a sua rotina: agenda, cadastro, controle, área do cliente. Abre no navegador, sem instalar nada.",
    titulo: "Sistema web feito para o jeito que você trabalha",
    intro: "Quando a planilha não dá mais conta, um sistema sob medida junta cadastros, controles e relatórios em um lugar só, com acesso para cada pessoa da equipe.",
    inclui: [
      "Levantamento das telas e das regras junto com você",
      "Acesso com senha e permissões por pessoa",
      "Relatórios com os números que você acompanha",
      "Integração com outros serviços, quando eles permitem",
    ],
    para: ["Agendamentos e atendimentos", "Controle de pedidos, estoque ou equipe", "Área do cliente e portais internos"],
    perguntas: [
      { q: "Não sei explicar tecnicamente o que preciso. E agora?", a: "Nem precisa. Conte como você faz hoje e o que dá trabalho. A parte técnica é nossa." },
      { q: "Dá para começar pequeno?", a: "Sim, e é o que a gente recomenda: primeiro a parte que resolve o maior problema, depois as próximas." },
    ],
  },
  {
    slug: "blog-e-portal",
    tipo: "portal",
    resumo: "Para quem publica com frequência: notícias, artigos e guias, com um painel simples para escrever e agendar.",
    titulo: "Blog ou portal para quem tem o que publicar",
    intro: "Conteúdo organizado em editorias, leitura confortável no celular e páginas que o Google entende. Você escreve, o site cuida do resto.",
    inclui: [
      "Painel para escrever, revisar e agendar",
      "Categorias, busca e matérias relacionadas",
      "Mapa do site, RSS e dados estruturados para buscadores",
      "Espaços de anúncio, se fizer parte do plano",
    ],
    para: ["Portais de notícias e de nicho", "Empresas que querem atrair clientes com conteúdo", "Criadores e comunidades"],
    perguntas: [
      { q: "Consigo publicar sozinho?", a: "Sim. O painel é feito para quem escreve, não para quem programa, e mostramos como usar na entrega." },
      { q: "Vocês já fizeram portais?", a: "Sim. Anime Profile, Respawnou e Vibecoin estão no nosso portfólio e no ar." },
    ],
  },
  {
    slug: "suporte-e-manutencao",
    tipo: "suporte",
    resumo: "Para quem já tem site e quer alguém cuidando: hospedagem, cópias de segurança, correções e ajustes.",
    titulo: "Suporte para o seu site não virar problema seu",
    intro: "Site parado no tempo fica lento, desatualizado e vulnerável. A gente assume os cuidados técnicos e você tem com quem falar quando precisar.",
    inclui: ["Hospedagem em nosso servidor", "Cópias de segurança e certificado de segurança", "Correções e atualizações técnicas", "Ajustes de texto, imagem e contato"],
    para: ["Sites feitos por quem não atende mais", "Empresas sem equipe técnica", "Quem precisa mudar de hospedagem"],
    perguntas: [
      { q: "Vocês assumem um site feito por outra pessoa?", a: "Depende de como ele foi feito. Primeiro a gente olha e diz com franqueza se vale manter ou refazer." },
      { q: "O que eu preciso ter em mãos?", a: "O endereço do site e os acessos da hospedagem e do domínio. Não envie senhas no briefing: combinamos um jeito seguro depois." },
    ],
  },
];

export const servicoPorSlug = (slug: string) => SERVICOS.find((s) => s.slug === slug);

// ───────────── Planos ─────────────

export type PlanoId = "entrega" | "gestao";
export interface Plano {
  id: PlanoId;
  nome: string;
  pagamento: string;
  resumo: string;
  /** Ex.: "A partir de R$ 1.800". Vazio: a página diz que o valor vai na proposta. */
  preco: string;
  itens: string[];
  ideal: string;
  cta: string;
}

export const PLANOS: Plano[] = [
  {
    id: "entrega",
    nome: "Site entregue",
    pagamento: "Valor único",
    resumo: "Você recebe o site completo e coloca na hospedagem que quiser. Depois disso, ele é com você.",
    preco: "",
    itens: ["Arquivos completos do site", "Sem mensalidade", "Hospedagem e domínio por sua conta", "Suporte depois da entrega contratado à parte"],
    ideal: "Para quem já tem hospedagem, ou alguém que cuide da parte técnica.",
    cta: "Quero o site entregue",
  },
  {
    id: "gestao",
    nome: "Site cuidado",
    pagamento: "Entrada mais mensalidade",
    resumo: "O site fica no nosso servidor e a gente cuida de tudo. Você usa, e chama quando precisar.",
    preco: "",
    itens: ["Hospedagem em nosso servidor", "Suporte incluído na mensalidade", "Cópias de segurança e atualizações", "Certificado de segurança"],
    ideal: "Para quem quer o site funcionando sem pensar em servidor.",
    cta: "Quero o site cuidado",
  },
];

export const COMPARACAO: { item: string; entrega: string; gestao: string }[] = [
  { item: "Como você paga", entrega: "Um valor único, em duas parcelas", gestao: "Entrada em duas parcelas e uma mensalidade" },
  { item: "Onde o site fica", entrega: "Na sua hospedagem", gestao: "No nosso servidor" },
  { item: "Quem cuida do servidor", entrega: "Você, ou quem você indicar", gestao: "A Mídia Kest" },
  { item: "Suporte", entrega: "Contratado à parte, quando precisar", gestao: "Incluído na mensalidade" },
  { item: "Cópias de segurança", entrega: "Por sua conta", gestao: "Feitas por nós" },
  { item: "Domínio", entrega: "No seu nome", gestao: "No seu nome" },
];

// ───────────── Processo e dúvidas ─────────────

export const PROCESSO = [
  { t: "Briefing", d: "Você responde às perguntas no site. Não precisa saber nada técnico." },
  { t: "Proposta", d: "A gente lê, tira as dúvidas e envia valor e prazo por escrito. Você responde pelo site." },
  { t: "Desenvolvimento", d: "Com o contrato assinado e a primeira parcela paga, começamos." },
  { t: "Ajustes", d: "Você testa o protótipo no seu celular, aponta o que mudar e aprova." },
  { t: "No ar", d: "Publicamos no nosso servidor ou entregamos os arquivos para a sua hospedagem." },
];

export const DUVIDAS = [
  { q: "Quanto custa um site?", a: "Depende do tipo, da quantidade de páginas e do que ele precisa fazer. Por isso começamos pelo briefing: com as suas respostas, a proposta chega com o valor do seu projeto. Preencher não custa nada e não obriga a contratar." },
  { q: "Em quanto tempo fica pronto?", a: "O prazo vai escrito na proposta. Uma landing page é bem mais rápida do que uma loja ou um sistema. O que mais acelera é ter logo, fotos e informações em mãos." },
  { q: "Se eu escolher a mensalidade, o domínio é meu?", a: "Sim. O domínio é registrado no seu nome, nos dois formatos. Ele é o endereço do seu negócio e deve continuar com você." },
  { q: "Posso começar com a mensalidade e depois levar o site?", a: "Conte isso no briefing. As condições para levar o site para outra hospedagem vão escritas na proposta, antes de você fechar." },
  { q: "Como funciona o pagamento?", a: "O valor do desenvolvimento é dividido em duas partes iguais: 50% para começar e 50% quando você aprova o protótipo. No site cuidado, a mensalidade começa depois que o site está no ar. Você acompanha e paga tudo pela sua área no site." },
  { q: "Já tenho um site. Vocês melhoram ou refazem?", a: "As duas coisas. Informe o endereço no briefing e a gente avalia qual caminho compensa." },
];

// ───────────── Portfólio ─────────────

export interface Projeto {
  id: string;
  nome: string;
  tipo: PreviewKind;
  /** Projeto da casa ou feito para cliente. */
  origem: "proprio" | "cliente";
  texto: string;
  url?: string;
  /** Altura da imagem; todas têm 1000 px de largura (scripts/make-portfolio.mjs). */
  h: number;
}

export const PROJETOS: Projeto[] = [
  { id: "animeprofile", nome: "Anime Profile", tipo: "portal", origem: "proprio", texto: "Portal e comunidade de anime, com notícias, catálogo, perfis e álbum de figurinhas.", url: "https://animeprofile.com.br", h: 1736 },
  { id: "levelcards", nome: "Level Cards", tipo: "loja", origem: "cliente", texto: "Loja de cards colecionáveis, com catálogo por jogo e edição, promoções e cashback.", h: 1716 },
  { id: "raiafi", nome: "RaiaFi", tipo: "sistema", origem: "proprio", texto: "Painel que analisa oportunidades em finanças descentralizadas e explica o risco em português simples.", h: 903 },
  { id: "yone-jalecos", nome: "Yone Jalecos", tipo: "loja", origem: "cliente", texto: "Loja de scrubs e jalecos, com busca, categorias, mais vendidos e parcelamento em até 12 vezes.", url: "https://www.yonejalecos.com.br", h: 1736 },
  { id: "respawnou", nome: "Respawnou", tipo: "portal", origem: "proprio", texto: "Portal de games com notícias, guias, calendário de lançamentos e jogos no navegador.", url: "https://respawnou.com.br", h: 1736 },
  { id: "vibecoin", nome: "Vibecoin", tipo: "portal", origem: "proprio", texto: "Notícias e ferramentas de cripto: cotações em reais, conversor, simulador de aporte e guias.", url: "https://vibecoin.com.br", h: 1736 },
  { id: "criasite", nome: "CriaSite", tipo: "sistema", origem: "proprio", texto: "Ferramentas gratuitas para quem tem site, direto no navegador: imagens, QR code, textos e mais.", url: "https://criasite.app", h: 1736 },
  { id: "larissa-jalecos", nome: "Larissa Jalecos", tipo: "loja", origem: "cliente", texto: "Loja de jalecos e scrubs com categorias, lançamentos e link direto para o Instagram.", h: 2893 },
  { id: "alves-jalecos", nome: "Alve's Jalecos", tipo: "loja", origem: "cliente", texto: "Loja de moda hospitalar que atende todo o Paraguai, com vendas no varejo e no atacado.", h: 2238 },
  { id: "karate-paramoti", nome: "Karatê Paramoti", tipo: "institucional", origem: "cliente", texto: "Site da associação de karatê, com história, eventos e blog.", h: 1058 },
];
