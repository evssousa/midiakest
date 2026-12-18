import { data, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/esqueci";
import { Aviso, Campo, TelaAcesso } from "~/components/Painel";
import { BotaoWhats } from "~/components/ui";
import { clientIp, loginBlocked, registerFail } from "~/lib/auth.server";
import { exigirOrigem, idPorEmail, linkSenha } from "~/lib/cliente.server";
import { emailLigado, enviarLinkSenha } from "~/lib/email.server";

export const meta = () => [{ title: "Nova senha | Mídia Kest" }, { name: "robots", content: "noindex" }];
export const loader = () => ({ ligado: emailLigado() });

export async function action({ request }: Route.ActionArgs) {
  exigirOrigem(request);
  if (!emailLigado()) return data({ erro: "A recuperação por e-mail ainda não está ligada.", ok: "" }, { status: 400 });
  const chave = `senha:${clientIp(request)}`;
  if (loginBlocked(chave)) return data({ erro: "Muitos pedidos seguidos. Espere 15 minutos.", ok: "" }, { status: 429 });
  registerFail(chave);
  const email = String((await request.formData()).get("email") ?? "").trim().toLowerCase();
  // Sem esperar o envio e com a mesma resposta nos dois casos, para não revelar quem tem conta.
  void (async () => {
    const id = await idPorEmail(email);
    if (id) await enviarLinkSenha(email, await linkSenha(id));
  })().catch((e) => console.error("[senha]", (e as Error).message));
  return data({ erro: "", ok: "Se houver uma conta com este e-mail, o link chega em alguns minutos. Confira também o spam." });
}

export default function Esqueci({ loaderData, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <TelaAcesso titulo="Criar uma senha nova">
      {loaderData.ligado ? (
        <Form method="post" className="grid gap-6">
          <Campo rotulo="E-mail da sua conta" name="email" type="email" required autoComplete="username" />
          <Aviso erro={actionData?.erro} ok={actionData?.ok} escuro />
          <button className="btn mx-1" disabled={ocupado}>
            Receber o link
          </button>
        </Form>
      ) : (
        <>
          <p className="text-nevoa">Fale com a gente e enviamos um link para você criar outra senha.</p>
          <BotaoWhats className="btn mx-1 justify-self-start" texto="Olá! Esqueci a senha da área do cliente e preciso de um link novo." />
        </>
      )}
      <p>
        <Link to="/cliente/entrar" className="ligacao">
          Voltar para a entrada
        </Link>
      </p>
    </TelaAcesso>
  );
}
