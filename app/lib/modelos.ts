// Os modelos da Base Kest que o cliente pode ver em /modelos e escolher no briefing. Só entra modelo construído e aprovado.
// O código é o do layout na Base Kest. O exemplo navegável, o vídeo e as fotos saem de scripts/make-modelos.mjs.
export interface Modelo {
  id: string;
  tipo: "landing" | "institucional" | "loja" | "portal" | "sistema";
  nome: string;
  /** O negócio inventado do exemplo. */
  exemplo: string;
  para: string;
  texto: string;
  /** As páginas do exemplo. Sem isto: página única, como toda landing page. */
  paginas?: [nome: string, endereco: string][];
}

export const MODELOS: Modelo[] = [
  { id: "landing-corda", tipo: "landing", nome: "Corda", exemplo: "Aula de violão", para: "Professor particular, música, idiomas, reforço, mentoria", texto: "As cordas da foto vibram e tocam quando o mouse ou o dedo passa. A rolagem entra pela boca do violão até a primeira aula, e a pessoa escolhe um horário livre e pede pelo WhatsApp." },
  { id: "landing-mergulho", tipo: "landing", nome: "Mergulho", exemplo: "Espaço com piscina", para: "Espaço de lazer, chácara, salão de festa, pousada", texto: "A página mergulha na piscina de dia e sai à noite, com água que reage ao dedo. A pessoa escolhe a data no calendário, vê o preço e manda o pedido pronto pelo WhatsApp." },
  { id: "landing-reforma", tipo: "landing", nome: "Antes e depois", exemplo: "Estética automotiva", para: "Estética automotiva, reforma, jardinagem, limpeza", texto: "O carro começa coberto de poeira e fica limpo com a rolagem ou com o dedo. Depois a pessoa compara de perto e monta o próprio orçamento." },
  { id: "landing-anilhas", tipo: "landing", nome: "Anilhas", exemplo: "Academia", para: "Academia, artes marciais, funcional, dança", texto: "A barra ganha peso conforme a página rola. A pessoa vê os horários de cada dia, escolhe uma aula grátis e compara os planos por meses." },
  { id: "landing-prato", tipo: "landing", nome: "Prato", exemplo: "Nutricionista", para: "Nutrição, comida, doces e produtos redondos", texto: "O prato gira com a página e troca conforme o objetivo da pessoa. A mensagem do WhatsApp já sai escrita com o que ela escolheu." },
  { id: "institucional-letra", tipo: "institucional", nome: "Letra miúda", exemplo: "Escritório de advocacia", para: "Advocacia, contabilidade, seguros, imobiliária", texto: "Uma lente traduz o contrato para português claro. A pessoa encontra a área pelo que aconteceu com ela, e uma página mostra até que dia costuma dar tempo de agir.", paginas: [["Início", ""], ["Áreas", "areas"], ["Uma área", "areas/trabalho"], ["Advogados", "advogados"], ["Prazos", "prazos"], ["Contato", "fale-conosco"]] },
  { id: "institucional-olhar", tipo: "institucional", nome: "Olhar", exemplo: "Clínica veterinária", para: "Veterinária, pet shop, banho e tosa", texto: "O cachorro segue o mouse com os olhos, e a rolagem entra pela pupila dele até o consultório. A pessoa diz quando o bicho nasceu e vê a data de cada vacina.", paginas: [["Início", ""], ["Serviços", "servicos"], ["Um serviço", "servicos/consulta"], ["Equipe", "equipe"], ["Vacinas", "vacinas"], ["Contato", "fale-conosco"]] },
  { id: "institucional-pizza", tipo: "institucional", nome: "Meia a meia", exemplo: "Pizzaria", para: "Pizzaria, lanchonete, hamburgueria, restaurante", texto: "A pizza gira com a página e se divide em duas. A pessoa escolhe os sabores, vê o preço na hora e manda o pedido pronto pelo WhatsApp. Para festa, a conta de quantas pizzas pedir sai sozinha.", paginas: [["Início", ""], ["Cardápio", "cardapio"], ["A casa", "a-casa"], ["Entrega", "entrega"], ["Festas", "festas"]] },
  { id: "institucional-planta", tipo: "institucional", nome: "Planta baixa", exemplo: "Escritório de arquitetura", para: "Arquitetura, engenharia, construtora, imobiliária", texto: "A planta se risca, as paredes sobem e a casa aparece em 3D, com o sol na hora que a pessoa escolher. Cada projeto tem a sua página, e o visitante risca a própria casa.", paginas: [["Início", ""], ["Projetos", "projetos"], ["Um projeto", "projetos/casa-da-mangueira"], ["Escritório", "escritorio"], ["Como trabalhamos", "como-trabalhamos"], ["Risque a sua", "risque-a-sua"], ["Contato", "fale-conosco"]] },
  { id: "institucional-janelas", tipo: "institucional", nome: "Janelas", exemplo: "Clínica", para: "Clínica, salão, escritório, academia", texto: "Cada serviço é uma janela de foto que se abre. A pessoa vê quem atende em cada dia e pede o horário completando uma frase.", paginas: [["Início", ""], ["Especialidades", "especialidades"], ["Uma especialidade", "especialidades/cardiologia"], ["Equipe", "equipe"], ["Primeira visita", "primeira-visita"], ["Contato", "fale-conosco"]] },
  { id: "portal-capa", tipo: "portal", nome: "Primeira página", exemplo: "Notícias da cidade", para: "Jornal da cidade, portal de bairro, revista de um setor, associação", texto: "A capa mostra cinco notícias, e a rolagem dá mais espaço para uma de cada vez. O leitor escolhe o bairro, ouve a notícia em voz alta e procura por assunto. Você escreve e publica pelo painel.", paginas: [["Início", ""], ["Um assunto", "editoria/cidade"], ["Uma notícia", "noticias/ponte"], ["Busca", "noticias"], ["Agenda", "agenda"], ["Redação", "redacao"]] },
  { id: "portal-receitas", tipo: "portal", nome: "Vapor", exemplo: "Blog de receitas", para: "Blog de cozinha, canal de vídeo com site, marca de alimento, escola de culinária", texto: "A pessoa toca no que tem em casa, e o vapor da panela troca o prato pela receita que dá para fazer. Cada receita calcula as porções, abre um passo a passo com relógio e vai para a lista de compras.", paginas: [["Início", ""], ["Receitas", "receitas"], ["Uma receita", "receitas/ovos"], ["Dicas", "dicas"], ["Lista de compras", "lista"], ["Quem cozinha", "quem-cozinha"]] },
];

export const modeloPorId = (id: unknown) => MODELOS.find((m) => m.id === id);
