// Avisos para o cliente e para a agência: no aparelho de quem ligou (avisos.server.ts) e por e-mail.
// O e-mail é opcional: sem SMTP_HOST e SMTP_USER, ele não sai e tudo continua visível nos painéis.
// Uma falha aqui nunca impede a ação: o registro já está no banco.
import nodemailer from "nodemailer";
import type { Acesso } from "./acessos.ts";
import { contaPrincipal } from "./auth.server.ts";
import { empurrar } from "./avisos.server.ts";
import { resumo, type Respostas } from "./briefing.ts";
import { estimativaCurta, type Estimativa } from "./precos.ts";
import { absoluteUrl, SITE, TIPO_LABEL, type TipoId } from "./site.ts";

export const emailLigado = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
const umaLinha = (s: unknown) => String(s ?? "").replace(/[\r\n]+/g, " ");

async function enviar(m: { para: string | undefined; assunto: string; texto: string; responder?: { name: string; address: string } }) {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !m.para) return;
  const port = Number(process.env.SMTP_PORT || 465);
  try {
    await nodemailer
      .createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD }, connectionTimeout: 10_000, socketTimeout: 15_000 })
      .sendMail({ from: { name: SITE.name, address: SMTP_USER }, to: umaLinha(m.para), replyTo: m.responder, subject: umaLinha(m.assunto), text: m.texto });
  } catch (err) {
    console.error("[email] não enviado:", (err as Error).message);
  }
}

export function avisarBriefing(id: number, r: Respostas, protocolo: string, estimativa: Estimativa | null) {
  void empurrar({ acesso: "propostas" }, { titulo: `Pedido novo: ${r.empresa}`, texto: TIPO_LABEL[r.tipo as TipoId] ?? "Tipo a definir", caminho: `/admin/briefing/${id}` });
  const corpo = resumo(r).map((g) => `${g.titulo}\n${g.itens.map((i) => `- ${i.label}: ${i.valor}`).join("\n")}`);
  if (estimativa) corpo.unshift(`Orçamento mostrado ao cliente: ${estimativaCurta(estimativa, r.plano)}`);
  return enviar({
    para: process.env.BRIEFING_PARA,
    responder: { name: umaLinha(r.nome), address: umaLinha(r.email) },
    assunto: `Briefing ${protocolo}: ${TIPO_LABEL[r.tipo as TipoId] ?? "a definir"} para ${r.empresa}`,
    texto: `${corpo.join("\n\n")}\n\nPainel: ${absoluteUrl("/admin")}`,
  });
}

/** Aviso para a agência. O e-mail vai para BRIEFING_PARA; no aparelho, só para quem tem o acesso (ou para o responsável, se houver). */
export function avisarAgencia(assunto: string, texto: string, caminho: string, acesso: Acesso, responsavel?: number | null) {
  void empurrar({ acesso, responsavel }, { titulo: assunto, texto, caminho });
  return enviar({ para: process.env.BRIEFING_PARA, assunto, texto: `${texto}\n\nAbrir: ${absoluteUrl(caminho)}` });
}
/** Aviso para uma pessoa da equipe. 0: conta principal. */
export const avisarPessoa = (pessoa: number, titulo: string, texto: string, caminho: string) => empurrar({ pessoa }, { titulo, texto, caminho });
/** Aviso de segurança, só para o dono: vai para o e-mail de entrada dele também. */
export async function avisarDono(titulo: string, texto: string, caminho: string) {
  void empurrar({ pessoa: 0 }, { titulo, texto, caminho });
  // Sem o banco, vai para o e-mail das variáveis: um aviso nunca derruba a ação.
  const para = await contaPrincipal().then((c) => c.email, () => process.env.ADMIN_EMAIL);
  return enviar({ para, assunto: titulo, texto: `${texto}\n\nAbrir: ${absoluteUrl(caminho)}` });
}

/** Aviso para o cliente ou visitante. O conteúdo completo fica no site. */
export function avisarCliente(para: { email: string; clienteId: number | null }, assunto: string, texto: string, caminho: string) {
  if (para.clienteId) void empurrar({ cliente: para.clienteId }, { titulo: assunto, texto, caminho });
  return enviar({ para: para.email, assunto, texto: `${texto}\n\nLer no site: ${absoluteUrl(caminho)}\n\nMídia Kest` });
}

export const enviarLinkSenha = (para: string, caminho: string) =>
  enviar({ para, assunto: "Criar uma senha nova na Mídia Kest", texto: `Para criar uma senha nova, abra este endereço em até 24 horas:\n${absoluteUrl(caminho)}\n\nSe não foi você que pediu, ignore esta mensagem. A sua senha continua a mesma.` });
