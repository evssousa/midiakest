// Aviso por e-mail a cada briefing. Opcional: sem SMTP_HOST/BRIEFING_PARA, não envia nada.
// Uma falha aqui nunca impede o envio: o briefing já está gravado e aparece no painel.
import nodemailer from "nodemailer";
import { resumo, type Respostas } from "./briefing";
import { estimativaCurta, type Estimativa } from "./precos";
import { absoluteUrl, TIPO_LABEL, type TipoId } from "./site";

export async function avisarBriefing(r: Respostas, protocolo: string, estimativa: Estimativa | null) {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, BRIEFING_PARA } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !BRIEFING_PARA) return;
  const port = Number(process.env.SMTP_PORT || 465);
  const umaLinha = (s: unknown) => String(s ?? "").replace(/[\r\n]+/g, " ");
  const corpo = resumo(r).map((g) => `${g.titulo}\n${g.itens.map((i) => `- ${i.label}: ${i.valor}`).join("\n")}`);
  if (estimativa) corpo.unshift(`Simulação mostrada ao cliente: ${estimativaCurta(estimativa, r.plano)}`);
  try {
    await nodemailer
      .createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD }, connectionTimeout: 10_000, socketTimeout: 15_000 })
      .sendMail({
        from: { name: "Site Mídia Kest", address: SMTP_USER },
        to: BRIEFING_PARA,
        replyTo: { name: umaLinha(r.nome), address: umaLinha(r.email) },
        subject: `Briefing ${protocolo}: ${TIPO_LABEL[r.tipo as TipoId] ?? "a definir"} para ${umaLinha(r.empresa)}`,
        text: `${corpo.join("\n\n")}\n\nPainel: ${absoluteUrl("/admin")}`,
      });
  } catch (err) {
    console.error("[email] aviso de briefing não enviado:", (err as Error).message);
  }
}
