// O funcionário cria a própria senha a partir do link de uso único.
import { data, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/convite";
import { Aviso, Campo, TelaAcesso } from "~/components/Painel";
import { sameOrigin } from "~/lib/auth.server";
import { lerLinkEquipe, usarLinkEquipe } from "~/lib/equipe.server";
import { erroConta, SENHA_MIN } from "~/lib/pedidos";

export const meta = () => [{ title: "Criar senha | Painel Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" }];
export async function loader({ params }: Route.LoaderArgs) {
  const f = await lerLinkEquipe(params.token);
  return { nome: f?.nome.split(" ")[0] ?? "", email: f?.email ?? "" };
}

export async function action({ request, params }: Route.ActionArgs) {
  if (!sameOrigin(request)) throw new Response("Origem inválida", { status: 403 });
  const senha = String((await request.formData()).get("senha") ?? "");
  const erro = erroConta({ senha });
  if (erro) return data({ erro }, { status: 400 });
  const cookie = await usarLinkEquipe(params.token, senha);
  if (!cookie) return data({ erro: "Este link já foi usado ou venceu." }, { status: 400 });
  return redirect("/admin", { headers: { "Set-Cookie": cookie } });
}

export default function Convite({ loaderData, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  const { nome, email } = loaderData;
  return (
    <TelaAcesso titulo={email ? `Olá, ${nome}. Crie a sua senha` : "Este link não vale mais"}>
      {email ? (
        <Form method="post" className="grid gap-6">
          <p className="text-nevoa">
            Você vai entrar no painel da agência com o e-mail <strong className="[overflow-wrap:anywhere]">{email}</strong>.
          </p>
          <input type="hidden" name="usuario" autoComplete="username" value={email} readOnly />
          <Campo rotulo="Senha nova" name="senha" type="password" required minLength={SENHA_MIN} maxLength={200} autoComplete="new-password" ajuda={`Pelo menos ${SENHA_MIN} caracteres. Os acessos em outros aparelhos serão encerrados.`} />
          <Aviso erro={actionData?.erro} escuro />
          <button className="btn mx-1" disabled={ocupado}>
            Salvar e entrar
          </button>
        </Form>
      ) : (
        <>
          <p className="text-nevoa">Ele já foi usado ou passou de 3 dias. Peça outro a um administrador da agência.</p>
          <Link to="/admin/login" className="btn mx-1 justify-self-start">
            Entrar no painel
          </Link>
        </>
      )}
    </TelaAcesso>
  );
}
