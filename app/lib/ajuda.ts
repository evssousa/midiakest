// O que o assistente sabe e as regras que valem para qualquer resposta dele. Sem rede e sem banco: tudo aqui é testável.
import { RODADAS } from "./briefing.ts";
import { DIAS_TOLERANCIA, HORAS_VOLTA, MULTA } from "./financeiro.ts";
import { SITUACOES, situacaoDoCliente } from "./pedidos.ts";
import { COMPARACAO, DUVIDAS, PLANOS, PROCESSO, SERVICOS, TIPO_LABEL, type TipoId } from "./site.ts";

export const PERGUNTA_MAX = 500;
export const REGRAS_MAX = 6000;

/** Páginas que o assistente pode indicar. Ele nunca escreve um endereço por conta própria. */
export const PAGINAS: Record<string, string> = {
  "/briefing": "Pedir um projeto",
  "/planos": "Comparar os formatos",
  "/servicos": "Ver os serviços",
  ...Object.fromEntries(SERVICOS.map((s) => [`/servicos/${s.slug}`, `Ver ${TIPO_LABEL[s.tipo].toLowerCase()}`])),
  "/modelos": "Ver exemplos dos nossos sites",
  "/portfolio": "Ver o portfólio",
  "/cliente": "Abrir os meus pedidos",
  "/cliente/financeiro": "Abrir os pagamentos",
  "/cliente/ajuda": "Pedir ajuda a uma pessoa",
  "/cliente/conta": "Abrir a minha conta",
  "/cliente/senha": "Criar uma senha nova",
  "/termos": "Ler os termos",
  "/privacidade": "Ler a política de privacidade",
};

export interface Pronta {
  q: string;
  a: string;
  link?: string;
  /** Outras palavras que a pessoa pode usar. Só para a busca. */
  termos?: string;
  /** Escrita pelo dono no painel: ganha das que vêm no código. */
  dono?: boolean;
}

/** Como usar o site e a área do cliente. Só descreve o que já funciona. */
const FAZEMOS = "O que vocês fazem?"; // a resposta sai de oQueFazemos
export const USO: Pronta[] = [
  { q: "Como peço uma proposta?", a: "Conte o que você precisa em \"Pedir um projeto\". São cinco etapas com perguntas simples sobre o seu negócio, sem custo e sem compromisso. A proposta chega na sua área do cliente, com valor e prazo por escrito.", link: "/briefing", termos: "orcamento contratar comecar proposta criar pedido novo" },
  { q: FAZEMOS, a: "", link: "/servicos", termos: "servicos tipos trabalham oferecem desenvolvem agencia" },
  { q: "Qual é a diferença entre site entregue e site cuidado?", a: "No site entregue, você paga um valor único, em duas parcelas, recebe os arquivos e cuida da hospedagem. No site cuidado, você paga uma entrada, em duas parcelas, e uma mensalidade: o site fica no nosso servidor, com suporte e cópias de segurança incluídos.", link: "/planos", termos: "formatos planos mensalidade hospedagem comparar escolher melhor" },
  { q: "Como acompanho o meu pedido?", a: "Entre na área do cliente. Cada pedido mostra em que etapa está, o que já passou e o que depende de você agora. Eu não consigo ver os pedidos daqui.", link: "/cliente", termos: "andamento situacao status etapa cade ver projeto pronto" },
  { q: "Como crio a minha conta?", a: "A conta é criada no fim do pedido, quando você escolhe uma senha. O link para criar a conta vale por 7 dias. Se ele venceu, fale com uma pessoa da agência para receber outro.", termos: "cadastro cadastrar acesso convite link venceu expirou" },
  { q: "Esqueci a minha senha. O que eu faço?", a: "Na tela de entrada, toque em \"Esqueci a minha senha\" e siga as instruções para criar outra.", link: "/cliente/senha", termos: "entrar login trocar acessar consigo conta" },
  { q: "Como pago uma parcela?", a: "Abra Pagamentos na área do cliente e escolha a cobrança. A tela mostra como pagar, já com o valor certo. Pelo Mercado Pago, a confirmação é automática. No Pix direto, toque em \"Já paguei\" depois de pagar, para a agência conferir.", link: "/cliente/financeiro", termos: "pix qr code cobranca mensalidade fatura" },
  { q: "Já paguei e ainda aparece em aberto. É normal?", a: "Pode ser. Pelo Mercado Pago, a confirmação chega sozinha em alguns minutos. No Pix direto, uma pessoa da agência confere: toque em \"Já paguei\" na cobrança e aguarde. Se demorar, fale com a gente.", link: "/cliente/financeiro", termos: "confirmacao confirmado confirmou pendente comprovante caiu" },
  { q: "Posso pagar com cartão ou boleto?", a: "As formas disponíveis aparecem na tela de pagamento de cada cobrança, em Pagamentos. Pix sempre tem. Se precisar de outra forma, fale com uma pessoa da agência antes de fechar.", termos: "aceita credito debito forma formas" },
  { q: "O que acontece se eu atrasar a mensalidade?", a: `Você tem até ${DIAS_TOLERANCIA} dias corridos, contados do vencimento, para pagar, com uma multa única de ${MULTA}% sobre a mensalidade. Se o pagamento não for feito nesse prazo, o site sai do ar. Depois do pagamento, ele volta em até ${HORAS_VOLTA} horas.`, link: "/cliente/financeiro", termos: "atraso atrasada atrasado atrasei atrasar vencida venceu vencimento parar deixar sai sair derrubar tirar ar multa juros voltar volta" },
  { q: "E se eu atrasar uma parcela do projeto?", a: "O prazo do projeto fica pausado e volta a contar de onde parou quando o pagamento for confirmado. O site é publicado ou entregue depois da segunda parcela.", link: "/cliente/financeiro", termos: "atraso segunda primeira metade pausado pausar desenvolvimento" },
  { q: "Vocês emitem nota fiscal?", a: "Não emitimos nota fiscal. A cada pagamento confirmado, o recibo fica na área do cliente, em Pagamentos, pronto para imprimir ou salvar em PDF.", termos: "nota notas fiscais nf nfe nfse emite emitir emissao recibo comprovante" },
  { q: "Como vejo a prévia e peço mudanças?", a: "A prévia é a primeira versão do seu site. Quando ela fica pronta, aparece no seu pedido, na área do cliente. Toque em \"Abrir e comentar\", marque no próprio site os pontos que quer mudar e envie. Também dá para pedir as mudanças por texto. Se estiver tudo certo, aprove.", link: "/cliente", termos: "previa prototipo ajustes aprovar mudanca alterar testar versao comentar" },
  { q: "Como envio a minha logo, fotos e textos?", a: "Abra o seu pedido na área do cliente, toque em Recados e use \"Anexar arquivos\". Servem fotos, PDF, documentos e ZIP. Para arquivos muito grandes, mande um link do Google Drive no recado.", link: "/cliente", termos: "arquivo arquivos anexo anexar mandar imagem imagens upload material" },
  { q: "Dá para receber um aviso no celular?", a: "Dá. Na área do cliente, abra Conta e toque em \"Ligar avisos\". No iPhone, antes é preciso colocar o site na tela de início.", link: "/cliente/conta", termos: "notificacao notificacoes avisar aviso avisos push alerta" },
  { q: "Posso pedir algo a mais no projeto?", a: "Pode. Depois de assinar o termo, abra o pedido e toque em \"Pedir algo a mais\": os extras aparecem com o preço. Para algo que não está na lista, escreva nos recados e a agência responde com o valor.", link: "/cliente", termos: "extra extras adicional adicionar pagina incluir mais" },
  { q: "Vocês têm desconto por indicação?", a: "Quando a indicação está ligada, o seu endereço para indicar e as condições aparecem na página inicial da área do cliente. Se não aparecer, não há campanha agora.", link: "/cliente", termos: "indicar indicacao amigo credito ganhar cupom" },
  { q: "Vou assinar um contrato?", a: "Você assina um termo de trabalho, que explica como trabalhamos. Depois que você aceita a proposta, ele aparece no seu pedido. Leia com calma e assine ali mesmo, confirmando a sua senha. Uma cópia fica em \"Proposta e termo\", no pedido.", link: "/cliente", termos: "assinar assinatura documento copia termo trabalho funciona" },
  { q: "Meu site está com problema. O que eu faço?", a: "Peça ajuda na área do cliente, em Ajuda. Conte em qual página aconteceu, o que você fez e o que apareceu. A resposta chega no mesmo lugar.", link: "/cliente/ajuda", termos: "erro fora ar abre funciona conserto suporte chamado lento texto foto trocar" },
  { q: "Como são os sites de vocês?", a: "Sim. Na página Exemplos há modelos de landing page e de site institucional para abrir e navegar, com negócios inventados. O seu sai com as suas cores, letras, fotos e textos, e com outra abertura.", link: "/modelos", termos: "modelo template pronto layout demonstracao aparencia" },
  { q: "Vocês criam um visual só para mim?", a: `Sim. Ao fazer o pedido, escolha "Exclusivo, criado do zero". Fazemos um desenho só seu, com até ${RODADAS} rodadas de ajuste antes de construir. Custa mais e leva mais tempo do que partir de um modelo nosso, e o orçamento no fim já mostra o valor.`, link: "/briefing", termos: "exclusivo unico diferente personalizado layout design modelo template pronto zero animacao" },
  { q: "Vocês dão garantia?", a: "Sim. Por 90 dias depois da publicação ou da entrega, corrigimos sem custo qualquer falha no que foi combinado. No site cuidado, o suporte continua enquanto houver mensalidade.", termos: "garantia defeito falha bug erro corrigir conserto prazo" },
  { q: "Como cancelo?", a: "Avise pelos recados do pedido. Em até 7 dias da assinatura, você recebe de volta tudo o que pagou. Depois disso, antes de a prévia ficar pronta, devolvemos metade da primeira parcela; depois que ela fica pronta, a primeira parcela fica e a segunda não é cobrada. A mensalidade do site cuidado pode ser cancelada quando você quiser, sem multa. O termo de trabalho traz as regras completas.", termos: "cancelar desistir encerrar reembolso devolucao dinheiro volta" },
  { q: "Onde vocês ficam?", a: "Nosso atendimento é todo pela internet, para o Brasil inteiro. Você faz o pedido, conversa com a gente e acompanha o projeto por aqui.", termos: "endereco cidade local escritorio atendem regiao estado onde localizacao" },
  { q: "Vocês atendem por WhatsApp ou telefone?", a: "O atendimento é aqui pelo site, para tudo ficar registrado em um lugar só. Se eu não resolver, uma pessoa da agência responde.", termos: "whats numero contato atendimento" },
  { q: "Posso ver trabalhos que vocês já fizeram?", a: "Sim. O portfólio mostra os projetos que já desenvolvemos.", link: "/portfolio", termos: "exemplos portfolio referencias projetos feitos clientes" },
  { q: "O que vocês fazem com os meus dados?", a: "Usamos para entender o seu pedido, preparar a proposta e falar com você sobre o projeto. Não vendemos nem repassamos para anunciantes. A política de privacidade explica os detalhes e como pedir a exclusão.", link: "/privacidade", termos: "lgpd privacidade excluir apagar informacoes" },
];

const SIMULAR: Pronta = { q: "Dá para saber o preço agora?", a: "Sim. Conte o que você precisa e, no fim, o site calcula o orçamento com tudo o que você marcou. Antes de enviar, você pode alterar as respostas e calcular de novo. A proposta confirma o valor.", link: "/briefing", termos: "valor simular simulacao estimativa orcamento" };
const LINK_DUVIDA: Record<string, string> = { "Quanto custa um site?": "/briefing", "Como funciona o pagamento?": "/planos", "Já tenho um site. Vocês cuidam dele?": "/briefing" };
const TERMOS_DUVIDA: Record<string, string> = {
  "Quanto custa um site?": "valor investimento",
  "Em quanto tempo fica pronto?": "prazo demora dias entrega",
  "Se eu escolher a mensalidade, o domínio é meu?": "endereco registro nome proprio dono",
  "Como funciona o pagamento?": "parcelas entrada dividir metade",
  "Já tenho um site. Vocês cuidam dele?": "manutencao assumir feito outra pessoa reformar refazer melhorar atual antigo redesenho atualizar existente",
};

/** Regras escritas pelo dono em /admin/assistente: blocos separados por linha em branco, com a pergunta na primeira linha. */
export function lerRegras(regras: string): Pronta[] {
  return regras
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((b) => b.trim().split("\n"))
    .filter((l) => l[0])
    .map(([q, ...a]) => ({ q: q.trim(), a: a.join("\n").trim() || q.trim(), dono: true }));
}

/** Só letras e números, para saber se duas perguntas são a mesma. */
const so = (s: string) => limpa(s).replace(/[^a-z0-9]/g, "");

const PLURAL: Record<TipoId, string> = { landing: "landing pages", institucional: "sites institucionais", loja: "lojas virtuais", sistema: "sistemas web", portal: "blogs e portais" };
const oferecidos = (fora: string[]) => SERVICOS.filter((s) => !fora.includes(s.tipo));
/** Sem os serviços desativados em Preços. */
const oQueFazemos = (fora: string[]) => `Desenvolvemos ${oferecidos(fora).map((s) => PLURAL[s.tipo]).join(", ")}. Cuidamos só dos sites que nós desenvolvemos.`;

/** Tudo o que tem resposta pronta. As do dono vêm primeiro e tomam o lugar da mesma pergunta do código. */
export function prontas(regras = "", simulador = false, fora: string[] = []): Pronta[] {
  const vistas = new Set<string>();
  return [
    ...lerRegras(regras),
    ...(simulador ? [SIMULAR] : []),
    ...DUVIDAS.map((d) => ({ ...d, link: LINK_DUVIDA[d.q], termos: TERMOS_DUVIDA[d.q] })),
    ...USO.map((u) => (u.q === FAZEMOS ? { ...u, a: oQueFazemos(fora) } : u)),
    ...oferecidos(fora).flatMap((s) => s.perguntas.map((p) => ({ ...p, link: `/servicos/${s.slug}`, termos: TIPO_LABEL[s.tipo] }))),
  ].filter((p) => !vistas.has(so(p.q)) && vistas.add(so(p.q)));
}

/** O texto que a IA recebe como única fonte. */
export function textoAjuda(regras = "", simulador = false, fora: string[] = []): string {
  return [
    ...(regras.trim() ? ["# Regras da agência (valem mais do que o resto)", regras.trim(), ""] : []),
    "# Perguntas e respostas",
    ...prontas(regras, simulador, fora).filter((d) => !d.dono).map((d) => `- ${d.q} ${d.a}`),
    "",
    "# Serviços",
    ...oferecidos(fora).map((s) => `- ${TIPO_LABEL[s.tipo]} (/servicos/${s.slug}): ${s.resumo} Inclui: ${s.inclui.join("; ")}. Para: ${s.para.join("; ")}.`),
    "",
    "# Formatos de contratação",
    ...PLANOS.map((p) => `- ${p.nome} (${p.pagamento}): ${p.resumo} ${p.itens.join("; ")}. ${p.ideal}`),
    ...COMPARACAO.map((c) => `- ${c.item}: no site entregue, ${c.entrega}; no site cuidado, ${c.gestao}`),
    "",
    "# Etapas do trabalho",
    ...PROCESSO.map((p, i) => `${i + 1}. ${p.t}: ${p.d}`),
    "",
    "# Situações que aparecem no pedido",
    ...Object.keys(SITUACOES).map((id) => situacaoDoCliente(id)).map((s) => `- ${s.l}: ${s.txt}`),
  ].join("\n");
}

// ───────────── Dados pessoais ─────────────

/** Tira o que identifica alguém antes de guardar a pergunta e de mandar para a IA. Nomes não são reconhecidos: a tela pede para não escrever. */
export const mascarar = (s: string) =>
  s
    .replace(/\S*\/(?:cliente\/(?:convite|senha)|conversa)\/[\w-]+/gi, "[link]")
    .replace(/[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>(),;]+/g, "[e-mail]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[chave]")
    .replace(/\b[0-9a-z]{2}\.[0-9a-z]{3}\.[0-9a-z]{3}\/[0-9a-z]{4}-\d{2}\b/gi, "[documento]")
    .replace(/\+?\(?\d[\d\s().\/-]{6,}\d/g, (n) => (n.replace(/\D/g, "").length >= 8 ? "[número]" : n))
    .replace(/\bMK[A-Z2-9]{6}\b/g, "[protocolo]");

// ───────────── Busca nas respostas prontas ─────────────

const limpa = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const VAZIAS = new Set(
  "a o as os um uma uns umas de do da dos das em no na nos nas por para pra pro com sem e ou que se eu voce voces meu minha meus minhas seu sua seus suas me te lhe a gente ele ela eles elas isso isto esse essa este esta aqui ai la como qual quais quando quem ser sou sao foi era estar estao ter tem tenho temos tinha ha ir vai vou vao pode posso podem poderia quero queria gostaria saber fazer faz fazem faco nao sim ja mais muito bem so tambem depois antes ate sobre entre oi ola bom boa dia tarde noite favor ajuda duvida fica ficar ficam dar deu dao".split(" "),
);
/** Palavras da mesma família contam como uma só. */
const FAMILIAS: [RegExp, string][] = [
  [/^(pag(ar|o|a|am|amento|amentos|uei|ando)|pix)$/, "pagar"],
  [/^(prec\w+|cust\w+|valor\w*|quanto|orcament\w+|cobram?|caro|barato)$/, "preco"],
  [/^(praz\w+|demor\w+|semanas?|rapid\w+|urgente|tempo)$/, "prazo"],
  [/^(cancel\w+|desist\w+|reembols\w+)$/, "cancelar"],
  [/^(senhas?|login|logar)$/, "senha"],
  [/^(esquec\w+|esqueci|perdi|recuper\w+)$/, "esqueci"],
  [/^(hosped\w+|servidor)$/, "hospedar"],
  [/^mensal\w*$/, "mensal"],
  [/^parcel\w+$/, "parcela"],
  [/^(lojas?|ecommerce|vender|vendas?)$/, "loja"],
  [/^(erros?|problemas?|defeito|bug|quebr\w+|travou|caiu)$/, "problema"],
  [/^(whats|whatsapp|zap|telefone|ligar|ligacao)$/, "whats"],
  [/^(exemplos?|portfolio|trabalhos?)$/, "portfolio"],
  [/^(modelos?|templates?)$/, "modelo"],
  [/^(logo|logomarca|logotipo)$/, "logo"],
  [/^contratos?$/, "contrato"],
  [/^(emit\w+|emiss\w+)$/, "emitir"],
  [/^(atras\w+|vencid[oa]s?|venceu)$/, "atraso"],
  [/^assin\w+$/, "assinar"],
  [/^(anunci\w+|trafego|ads)$/, "anuncio"],
];
const palavras = (s: string) => {
  const l = limpa(s).match(/[a-z0-9]+/g) ?? [];
  return [...new Set(l.filter((p) => p.length > 1 && !VAZIAS.has(p)).map((p) => FAMILIAS.find(([r]) => r.test(p))?.[1] ?? p.replace(/(oes|aes)$/, "ao").replace(/s$/, "")))];
};

/** A resposta pronta que melhor combina, ou null quando nenhuma chega perto: melhor oferecer uma pessoa do que responder outra coisa. */
export function buscar(pergunta: string, itens: Pronta[]): Pronta | null {
  const quer = palavras(pergunta);
  if (!quer.length) return null;
  const indice = itens.map((i) => ({ i, titulo: new Set(palavras(i.q)), forte: new Set(palavras(i.termos ?? "")), fraca: new Set(palavras(i.a)) }));
  // Palavra rara vale mais; palavra que ninguém usa conta contra.
  const peso = new Map(quer.map((p) => [p, Math.log(1 + itens.length / (1 + indice.filter((x) => x.titulo.has(p) || x.forte.has(p)).length))]));
  const total = [...peso.values()].reduce((a, b) => a + b, 0);
  let melhor: { i: Pronta; nota: number } | null = null;
  for (const x of indice) {
    const combina = quer.reduce((s, p) => s + peso.get(p)! * (x.titulo.has(p) ? 1 : x.forte.has(p) ? 0.9 : x.fraca.has(p) ? 0.35 : 0), 0) / total;
    // Entre respostas que servem, a do dono passa na frente.
    const nota = combina + (x.i.dono && combina >= 0.5 ? 0.5 : 0);
    if (!melhor || nota > melhor.nota + 1e-9) melhor = { i: x.i, nota };
  }
  return melhor && melhor.nota >= 0.5 ? melhor.i : null;
}

/** A busca pode escolher uma pergunta vizinha: a resposta diz qual pergunta está respondendo, a não ser que seja a mesma. */
export function comPergunta(pergunta: string, p: Pronta): string {
  return p.q === p.a || so(p.q) === so(pergunta) ? p.a : `Sobre "${p.q}"\n${p.a}`;
}

// ───────────── Respostas que não precisam de IA ─────────────

export function respostaSimples(pergunta: string): { texto: string; pessoa?: boolean } | null {
  const t = limpa(pergunta).replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  if (/^(oi+|ola|opa|e ai|bom dia|boa tarde|boa noite|tudo bem|oi tudo bem|ola tudo bem)$/.test(t)) return { texto: "Olá! Pergunte sobre serviços, formatos, pagamento ou como usar a área do cliente." };
  if (/^(muito )?(obrigad[oa]|valeu|vlw|ok|certo|entendi|beleza|perfeito|show)( muito)?( obrigad[oa])?$/.test(t)) return { texto: "De nada! Se surgir outra dúvida, é só escrever." };
  if (/\b(falar|conversar|chamar?|atendimento)\b.*\b(atendente|humano|humana|pessoa|alguem|responsavel|vendedor)\b/.test(t) || /^(atendente|humano|pessoa)$/.test(t))
    return { texto: "Claro. Escreva a sua mensagem no formulário e uma pessoa da agência responde.", pessoa: true };
  return null;
}

// ───────────── Conferência do que a IA escreveu ─────────────

const NUM = "(?:\\d[\\d.,]*|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|doze|quinze|vinte|trinta)";
const COMPROMISSO = new RegExp(`r\\$\\s*[\\d.,]+|\\b${NUM}\\s*(?:%|(?:por cento|reais|mil|horas?|dias?|semanas?|mes|meses|anos?|x|vezes|parcelas)(?![a-z]))`, "g");
const compromissos = (s: string) => (limpa(s).match(COMPROMISSO) ?? []).map((c) => c.replace(/\s+/g, " ").replace(/[.,]+$/, ""));

/** Verdadeiro quando a resposta cita valor, prazo, porcentagem ou parcelas que não estão no texto de ajuda. Essa resposta não é mostrada. */
export function inventou(resposta: string, base: string): boolean {
  const pode = new Set(compromissos(base));
  return compromissos(resposta).some((c) => !pode.has(c)) || /https?:|www\.|@/i.test(resposta);
}
