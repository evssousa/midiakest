// Cria a senha nova a partir do link de uso único.
import { data, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/senha";
import { Aviso, Campo, TelaAcesso } from "~/components/Painel";
import { exigirOrigem, linkSenhaValido, usarLinkSenha } from "~/lib/cliente.server";
import { erroConta, SENHA_MIN } from "~/lib/pedidos";

export const meta = () => [{ title: "Nova senha | Mídia Kest" }, { name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" }];
export const loader = async ({ params }: Route.LoaderArgs) => ({ vale: (await linkSenhaValido(params.token)) !== null });

export async function action({ request, params }: Route.ActionArgs) {
  exigirOrigem(request);
  const senha = String((await request.formData()).get("senha") ?? "");
  const erro = erroConta({ senha });
  if (erro) return data({ erro }, { status: 400 });
  const cookie = await usarLinkSenha(params.token, senha);
  if (!cookie) return data({ erro: "Este link já foi usado ou venceu." }, { status: 400 });
  return redirect("/cliente", { headers: { "Set-Cookie": cookie } });
}

export default function Senha({ loaderData, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <TelaAcesso titulo={loaderData.vale ? "Crie uma senha nova" : "Este link não vale mais"}>
      {loaderData.vale ? (
        <Form method="post" className="grid gap-6">
          <Campo rotulo="Senha nova" name="senha" type="password" required minLength={SENHA_MIN} maxLength={200} autoComplete="new-password" ajuda={`Pelo menos ${SENHA_MIN} caracteres. Os acessos em outros aparelhos serão encerrados.`} />
          <Aviso erro={actionData?.erro} escuro />
          <button className="btn mx-1" disabled={ocupado}>
            Salvar e entrar
          </button>
        </Form>
      ) : (
        <>
          <p className="text-nevoa">Ele já foi usado ou passou de 24 horas.</p>
          <Link to="/cliente/senha" className="btn mx-1 justify-self-start">
            Pedir outro link
          </Link>
        </>
      )}
    </TelaAcesso>
  );
}
