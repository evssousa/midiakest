// Termo de trabalho que o cliente assina (no código e no banco ele ainda se chama "contrato") e o preenchimento com os dados do pedido.
// Se o dono deixar um trecho [DEFINIR: ...] no texto, o site não libera a assinatura.
import { DIAS_TOLERANCIA, HORAS_VOLTA, MULTA, dataCurta, documentoLegivel, parcelas } from "./financeiro.ts";
import { reais } from "./precos.ts";

export interface Contratacao {
  /** Só com isto ligado o cliente consegue assinar. */
  liberado: boolean;
  nome: string;
  documento: string;
  endereco: string;
  foro: string;
  pixTipo: string;
  pixChave: string;
  pixNome: string;
  pixCidade: string;
  /** Dias para pagar cada parcela depois de criada. */
  diasParcela: number;
  contrato: string;
}

export const MODELO = `## Quem participa
Agência: {{AGENCIA}}, {{AGENCIA_DOCUMENTO}}, {{AGENCIA_ENDERECO}}.
Cliente: {{CLIENTE}}, {{CLIENTE_DOCUMENTO}}, {{CLIENTE_ENDERECO}}, e-mail {{CLIENTE_EMAIL}}.
Este termo explica como trabalhamos. Ao assinar, você concorda com ele.

## O que vamos fazer
O projeto do pedido {{PROTOCOLO}}, no formato {{FORMATO}}:
{{ESCOPO}}
O que não está descrito acima recebe um orçamento próprio antes de ser feito.

## Prazo
{{PRAZO}}
O prazo começa a contar quando a primeira parcela é confirmada e recebemos o material necessário. Se o material ou as suas respostas atrasarem, a entrega atrasa na mesma medida.

## Pagamento do projeto
O desenvolvimento custa {{VALOR}}, dividido em duas parcelas: {{PARCELA1}} para começar e {{PARCELA2}} na aprovação do protótipo.
Se uma parcela atrasar, o prazo do projeto fica pausado e volta a contar de onde parou quando o pagamento for confirmado. O site é publicado ou entregue depois da segunda parcela.

{{#MENSALIDADE}}
## Mensalidade
Depois da publicação, você paga {{MENSAL}} por mês. A mensalidade inclui hospedagem no nosso servidor, suporte, cópias de segurança e atualizações.
Se atrasar, há uma multa única de ${MULTA}% sobre a mensalidade, e você tem até ${DIAS_TOLERANCIA} dias corridos, contados do vencimento, para pagar. Sem o pagamento nesse prazo, o site sai do ar. Depois do pagamento, ele volta em até ${HORAS_VOLTA} horas.
Você pode cancelar a mensalidade quando quiser, sem multa, avisando pelos recados do pedido. O mês já pago não é devolvido, e o site fica no ar até o fim dele.
{{/MENSALIDADE}}
{{#LEVAR}}
## Se quiser levar o site
Como site entregue, este projeto custaria {{ENTREGUE}}. Depois da segunda parcela, você pode levar o site para outra hospedagem quando quiser. Somamos as duas parcelas e as mensalidades que você já pagou: se a soma for menor que {{ENTREGUE}}, você paga só a diferença. Se for igual ou maior, não paga nada a mais. Multas por atraso, extras e serviços de terceiros não entram na soma.
Você então recebe os arquivos completos do site, e a mensalidade termina. Se preferir encerrar sem levar o site, não paga a diferença: ele sai do ar e os arquivos não são entregues.
{{/LEVAR}}
{{#ENTREGA}}
## Entrega
Depois da segunda parcela, você recebe os arquivos completos do site. A hospedagem fica por sua conta, e o suporte depois da entrega é contratado à parte.
{{/ENTREGA}}

## Protótipo e ajustes
Você avalia o protótipo pela área do cliente e pode aprovar ou pedir ajustes dentro do que foi combinado. A aprovação encerra a fase de ajustes.

## Conteúdo e domínio
Você garante que pode usar os textos, as imagens e as marcas que enviar. O domínio é registrado no seu nome. Serviços de terceiros, como domínio, meios de pagamento e frete, seguem os preços e as regras de quem os oferece.

## De quem é cada parte
A sua marca, os textos, as imagens, o domínio e os dados do seu negócio e dos seus clientes são seus.
O site é montado sobre uma base da agência: o código e os sistemas que usamos em vários projetos, como formulário, painel e agendamento. Essa base continua sendo da agência. Quando você recebe os arquivos do site, recebe junto o direito de usar a base nele, sem prazo para acabar e sem pagar a mais por isso, e pode contratar outra pessoa para mexer no site. Só não pode vender nem repassar a base separada do site.
O visual e as funções que criamos só para você não são copiados para outros clientes. Se outra pessoa pedir algo parecido, fazemos de novo para ela, sem usar nada do seu negócio.

## Portfólio
Podemos mostrar o projeto publicado em nosso portfólio. Se preferir que não, avise pelos recados do pedido.

## Garantia
Por 90 dias depois da publicação ou da entrega dos arquivos, corrigimos sem custo qualquer falha no que foi combinado: algo que não funciona ou não aparece como deveria. A garantia não cobre funções novas, mudanças de texto ou de visual depois da aprovação, nem problemas causados por alterações feitas por outras pessoas, pela hospedagem escolhida por você ou por serviços de terceiros.

## Desistência
Você avisa pelos recados do pedido, e o que for devolvido volta em até 10 dias, pelo mesmo meio do pagamento.
- Em até 7 dias da assinatura, você pode desistir sem dar motivo e recebe de volta tudo o que pagou, como prevê o artigo 49 do Código de Defesa do Consumidor.
- Depois dos 7 dias e antes de o protótipo ficar pronto, devolvemos metade da primeira parcela.
- Depois que o protótipo fica pronto, a primeira parcela não é devolvida, porque paga o trabalho já feito. A segunda parcela não é cobrada se você desistir antes de aprovar o protótipo.
- Depois da segunda parcela, o projeto está entregue e vale a garantia.
Se nós desistirmos do projeto, ou se a entrega atrasar mais de 30 dias além do prazo por nossa causa, você pode encerrar e recebe de volta tudo o que pagou pelo desenvolvimento.

## Dados pessoais e assinatura
Usamos os seus dados só para cumprir este termo e as obrigações legais, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018). A assinatura é feita pela área do cliente. Ficam registrados o texto assinado, a data e a hora, a conta, o endereço IP e o navegador usados.`;

export const CONTRATACAO_VAZIA: Contratacao = { liberado: false, nome: "", documento: "", endereco: "", foro: "", pixTipo: "documento", pixChave: "", pixNome: "", pixCidade: "", diasParcela: 5, contrato: MODELO };

const MARCAS = ["AGENCIA", "AGENCIA_DOCUMENTO", "AGENCIA_ENDERECO", "CLIENTE", "CLIENTE_DOCUMENTO", "CLIENTE_ENDERECO", "CLIENTE_EMAIL", "PROTOCOLO", "FORMATO", "ESCOPO", "PRAZO", "VALOR", "PARCELA1", "PARCELA2", "MENSAL", "ENTREGUE", "FORO"];
const BLOCOS = ["MENSALIDADE", "LEVAR", "ENTREGA"];
/** Sem estes, o contrato não diz quem contrata, o quê e por quanto. */
const ESSENCIAIS = ["AGENCIA", "AGENCIA_DOCUMENTO", "CLIENTE", "CLIENTE_DOCUMENTO", "ESCOPO", "PRAZO", "VALOR", "PARCELA1", "PARCELA2", "MENSAL"];

/** O que impede de liberar a assinatura. Vazio: pode liberar. */
export function pendenciasContrato(c: Contratacao): string[] {
  const l: string[] = [];
  if (!c.nome) l.push("Nome ou razão social da agência");
  if (!c.documento) l.push("CPF ou CNPJ da agência");
  if (!c.endereco) l.push("Endereço da agência");
  if (!c.foro && c.contrato.includes("{{FORO}}")) l.push("Cidade do foro");
  const definir = c.contrato.match(/\[DEFINIR/g)?.length ?? 0;
  if (definir) l.push(definir === 1 ? "1 trecho marcado com [DEFINIR] no termo" : `${definir} trechos marcados com [DEFINIR] no termo`);
  const usadas = [...c.contrato.matchAll(/\{\{[#/]?(\w+)\}\}/g)].map((m) => m[1]);
  for (const m of new Set(usadas)) if (!MARCAS.includes(m) && !BLOCOS.includes(m)) l.push(`Marcação desconhecida no termo: {{${m}}}`);
  for (const m of ESSENCIAIS) if (!usadas.includes(m)) l.push(`Falta {{${m}}} no termo`);
  for (const b of BLOCOS) if (c.contrato.split(`{{#${b}}}`).length !== c.contrato.split(`{{/${b}}}`).length) l.push(`O bloco {{#${b}}} precisa terminar com {{/${b}}}`);
  return l;
}

export interface DadosContrato {
  protocolo: string;
  plano: "entrega" | "gestao";
  escopo: string;
  prazo: string;
  valor: number;
  mensal: number;
  /** Site cuidado: quanto custaria como site entregue. 0: a regra de levar o site não entra no termo. */
  entregue: number;
  cliente: { nome: string; documento: string; endereco: string; email: string };
}

export function montarContrato(c: Contratacao, d: DadosContrato): string {
  const [p1, p2] = parcelas(d.valor);
  // O espaço especial do formato de moeda vira espaço comum, para o texto (e o código dele) ser sempre o mesmo.
  const din = (v: number) => reais(v).replace(/\u00a0/g, " ");
  const v: Record<string, string> = {
    AGENCIA: c.nome, AGENCIA_DOCUMENTO: c.documento && documentoLegivel(c.documento), AGENCIA_ENDERECO: c.endereco, FORO: c.foro,
    CLIENTE: d.cliente.nome, CLIENTE_DOCUMENTO: d.cliente.documento ? documentoLegivel(d.cliente.documento) : "[CPF ou CNPJ do cliente]", CLIENTE_ENDERECO: d.cliente.endereco, CLIENTE_EMAIL: d.cliente.email,
    PROTOCOLO: d.protocolo, FORMATO: d.plano === "gestao" ? "site cuidado" : "site entregue", ESCOPO: d.escopo, PRAZO: d.prazo,
    VALOR: din(d.valor), PARCELA1: din(p1), PARCELA2: din(p2), MENSAL: din(d.mensal), ENTREGUE: din(d.entregue),
  };
  const bloco = (t: string, nome: string, fica: boolean) => t.replace(new RegExp(`\\{\\{#${nome}\\}\\}([\\s\\S]*?)\\{\\{/${nome}\\}\\}`, "g"), fica ? "$1" : "");
  let t = c.contrato.replace(/\r\n/g, "\n");
  t = bloco(t, "MENSALIDADE", d.plano === "gestao" && d.mensal > 0);
  t = bloco(t, "LEVAR", d.plano === "gestao" && d.entregue > 0);
  t = bloco(t, "ENTREGA", d.plano === "entrega");
  // Uma passada só: o que o cliente ou a proposta escreveram não é lido como marcação.
  return t.replace(/\{\{(\w+)\}\}/g, (m, k) => (Object.hasOwn(v, k) ? v[k] : m)).replace(/\n{3,}/g, "\n\n").trim();
}

export interface Proposta {
  id: number;
  plano: "entrega" | "gestao";
  escopo: string;
  prazo: string;
  valor: number;
  /** Desconto de indicação já tirado do valor. */
  desconto: number;
  mensal: number;
  /** Site cuidado: quanto custaria como site entregue, já sem o desconto. 0: não se aplica. */
  entregue: number;
  validade: string;
  status: "enviada" | "aceita" | "recusada" | "substituida";
  criadoEm: string;
}
export const validadeLegivel = (p: Proposta) => dataCurta(p.validade);
