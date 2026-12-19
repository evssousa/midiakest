// Avisos por e-mail. Opcional: sem SMTP_HOST e SMTP_USER, nada é enviado e tudo continua visível nos painéis.
// Uma falha aqui nunca impede a ação: o registro já está no banco.
import nodemailer from "nodemailer";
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

export function avisarBriefing(r: Respostas, protocolo: string, estimativa: Estimativa | null) {
  const corpo = resumo(r).map((g) => `${g.titulo}\n${g.itens.map((i) => `- ${i.label}: ${i.valor}`).join("\n")}`);
  if (estimativa) corpo.unshift(`Simulação mostrada ao cliente: ${estimativaCurta(estimativa, r.plano)}`);
  return enviar({
    para: process.env.BRIEFING_PARA,
    responder: { name: umaLinha(r.nome), address: umaLinha(r.email) },
    assunto: `Briefing ${protocolo}: ${TIPO_LABEL[r.tipo as TipoId] ?? "a definir"} para ${r.empresa}`,
    texto: `${corpo.join("\n\n")}\n\nPainel: ${absoluteUrl("/admin")}`,
  });
}

/** Aviso curto para a agência, com o endereço da tela do painel. */
export const avisarAgencia = (assunto: string, texto: string, caminho: string) => enviar({ para: process.env.BRIEFING_PARA, assunto, texto: `${texto}\n\nAbrir: ${absoluteUrl(caminho)}` });

/** Aviso curto para o cliente ou visitante. O conteúdo completo fica no site. */
export const avisarCliente = (para: string, assunto: string, texto: string, caminho: string) =>
  enviar({ para, assunto, texto: `${texto}\n\nLer no site: ${absoluteUrl(caminho)}\n\nMídia Kest` });

export const enviarLinkSenha = (para: string, caminho: string) =>
  enviar({ para, assunto: "Criar uma senha nova na Mídia Kest", texto: `Para criar uma senha nova, abra este endereço em até 24 horas:\n${absoluteUrl(caminho)}\n\nSe não foi você que pediu, ignore esta mensagem. A sua senha continua a mesma.` });
