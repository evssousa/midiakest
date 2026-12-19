// Modelo do contrato e o preenchimento com os dados do pedido.
// É um RASCUNHO para revisão de advogado. Os pontos que dependem do dono estão como [DEFINIR: ...] e,
// enquanto existir um deles no texto, o site não libera a assinatura.
import { DIAS_TOLERANCIA, dataCurta, documentoLegivel, parcelas } from "./financeiro.ts";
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

export const MODELO = `## 1. Partes
CONTRATADA: {{AGENCIA}}, {{AGENCIA_DOCUMENTO}}, com endereço em {{AGENCIA_ENDERECO}}.
CONTRATANTE: {{CLIENTE}}, {{CLIENTE_DOCUMENTO}}, com endereço em {{CLIENTE_ENDERECO}}, e-mail {{CLIENTE_EMAIL}}.

## 2. O que será feito
A CONTRATADA vai desenvolver o projeto do pedido {{PROTOCOLO}}, no formato {{FORMATO}}, com este escopo:
{{ESCOPO}}
O que não está descrito acima não faz parte deste contrato e recebe orçamento próprio antes de ser feito.

## 3. Prazo
{{PRAZO}}
O prazo começa a contar da confirmação da primeira parcela e do recebimento do material necessário. Atraso no envio de material ou nas respostas do CONTRATANTE adia a entrega na mesma medida.

## 4. Valor e pagamento
O valor do desenvolvimento é de {{VALOR}}, dividido em duas parcelas: {{PARCELA1}} para o início do trabalho e {{PARCELA2}} na aprovação do protótipo.
[DEFINIR: o que acontece se uma das duas parcelas atrasar, como multa, juros e suspensão do trabalho]

{{#MENSALIDADE}}
## 5. Mensalidade
Depois da publicação, o CONTRATANTE paga {{MENSAL}} por mês. A mensalidade inclui hospedagem no servidor da CONTRATADA, suporte, cópias de segurança e atualizações.
Se a mensalidade não for paga no vencimento, o CONTRATANTE tem até ${DIAS_TOLERANCIA} dias corridos, contados do vencimento, para pagar. Sem o pagamento nesse prazo, a CONTRATADA tira o site do ar.
[DEFINIR: multa e juros da mensalidade, se houver, como o site volta ao ar depois do pagamento, prazo mínimo, aviso para cancelar, reajuste e as condições para levar o site para outra hospedagem]
{{/MENSALIDADE}}
{{#ENTREGA}}
## 5. Entrega
Depois da segunda parcela, a CONTRATADA entrega os arquivos completos do site. A hospedagem e o suporte depois da entrega ficam por conta do CONTRATANTE e podem ser contratados à parte.
{{/ENTREGA}}

## 6. Protótipo e ajustes
O CONTRATANTE avalia o protótipo pela área do cliente e pode aprovar ou pedir ajustes dentro do escopo. A aprovação encerra a fase de ajustes.
[DEFINIR: quantas rodadas de ajustes estão incluídas e o prazo para o cliente responder]

## 7. Conteúdo e domínio
O CONTRATANTE garante que pode usar os textos, as imagens e as marcas que enviar. O domínio é registrado em nome do CONTRATANTE. Serviços de terceiros, como domínio, meios de pagamento e frete, seguem os preços e as regras de quem os oferece.

## 8. Direitos sobre o projeto
[DEFINIR: o que passa a ser do cliente depois do pagamento e o que continua da agência, como componentes reaproveitados]
A CONTRATADA pode mostrar o projeto publicado em seu portfólio, salvo se o CONTRATANTE pedir o contrário por escrito.

## 9. Dados pessoais
As partes tratam os dados pessoais recebidos só para cumprir este contrato e obrigações legais, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018). A política de privacidade do site da CONTRATADA complementa esta cláusula.

## 10. Desistência e cancelamento
Quando o CONTRATANTE for consumidor, vale o direito de arrependimento em até 7 dias da contratação pela internet, previsto no artigo 49 do Código de Defesa do Consumidor.
[DEFINIR: regras para cancelar depois desse prazo, inclusive devolução ou cobrança pelo trabalho já feito]

## 11. Assinatura eletrônica
As partes aceitam a assinatura eletrônica feita pela área do cliente como prova da contratação. Ficam registrados o texto assinado, a data e a hora, a conta, o endereço IP e o navegador usados.

## 12. Foro
Fica escolhido o foro de {{FORO}}, respeitado o direito do consumidor de usar o foro do seu domicílio.`;

export const CONTRATACAO_VAZIA: Contratacao = { liberado: false, nome: "", documento: "", endereco: "", foro: "", pixTipo: "documento", pixChave: "", pixNome: "", pixCidade: "", diasParcela: 5, contrato: MODELO };

const MARCAS = ["AGENCIA", "AGENCIA_DOCUMENTO", "AGENCIA_ENDERECO", "CLIENTE", "CLIENTE_DOCUMENTO", "CLIENTE_ENDERECO", "CLIENTE_EMAIL", "PROTOCOLO", "FORMATO", "ESCOPO", "PRAZO", "VALOR", "PARCELA1", "PARCELA2", "MENSAL", "FORO"];
/** Sem estes, o contrato não diz quem contrata, o quê e por quanto. */
const ESSENCIAIS = ["AGENCIA", "AGENCIA_DOCUMENTO", "CLIENTE", "CLIENTE_DOCUMENTO", "ESCOPO", "PRAZO", "VALOR", "PARCELA1", "PARCELA2", "MENSAL"];

/** O que impede de liberar a assinatura. Vazio: pode liberar. */
export function pendenciasContrato(c: Contratacao): string[] {
  const l: string[] = [];
  if (!c.nome) l.push("Nome ou razão social da agência");
  if (!c.documento) l.push("CPF ou CNPJ da agência");
  if (!c.endereco) l.push("Endereço da agência");
  if (!c.foro) l.push("Cidade do foro");
  const definir = c.contrato.match(/\[DEFINIR/g)?.length ?? 0;
  if (definir) l.push(definir === 1 ? "1 trecho marcado com [DEFINIR] no contrato" : `${definir} trechos marcados com [DEFINIR] no contrato`);
  const usadas = [...c.contrato.matchAll(/\{\{[#/]?(\w+)\}\}/g)].map((m) => m[1]);
  for (const m of new Set(usadas)) if (!MARCAS.includes(m) && m !== "MENSALIDADE" && m !== "ENTREGA") l.push(`Marcação desconhecida no contrato: {{${m}}}`);
  for (const m of ESSENCIAIS) if (!usadas.includes(m)) l.push(`Falta {{${m}}} no contrato`);
  for (const b of ["MENSALIDADE", "ENTREGA"]) if (c.contrato.split(`{{#${b}}}`).length !== c.contrato.split(`{{/${b}}}`).length) l.push(`O bloco {{#${b}}} precisa terminar com {{/${b}}}`);
  return l;
}

export interface DadosContrato {
  protocolo: string;
  plano: "entrega" | "gestao";
  escopo: string;
  prazo: string;
  valor: number;
  mensal: number;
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
    VALOR: din(d.valor), PARCELA1: din(p1), PARCELA2: din(p2), MENSAL: din(d.mensal),
  };
  const bloco = (t: string, nome: string, fica: boolean) => t.replace(new RegExp(`\\{\\{#${nome}\\}\\}([\\s\\S]*?)\\{\\{/${nome}\\}\\}`, "g"), fica ? "$1" : "");
  let t = c.contrato.replace(/\r\n/g, "\n");
  t = bloco(t, "MENSALIDADE", d.plano === "gestao" && d.mensal > 0);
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
  mensal: number;
  validade: string;
  status: "enviada" | "aceita" | "recusada" | "substituida";
  criadoEm: string;
}
export const validadeLegivel = (p: Proposta) => dataCurta(p.validade);
