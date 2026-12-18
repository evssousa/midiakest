import { data, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/entrar";
import { Aviso, Campo, TelaAcesso } from "~/components/Painel";
import { clienteAtual, entrar, exigirOrigem } from "~/lib/cliente.server";
import { voltaSegura } from "~/lib/pedidos";

export const meta = () => [{ title: "Área do cliente | Mídia Kest" }, { name: "robots", content: "noindex" }];

const volta = (request: Request) => voltaSegura(new URL(request.url).searchParams.get("volta"));

export async function loader({ request }: Route.LoaderArgs) {
  if (await clienteAtual(request)) throw redirect(volta(request));
  return null;
}

export async function action({ request }: Route.ActionArgs) {
  exigirOrigem(request);
  const f = await request.formData();
  const r = await entrar(request, String(f.get("email") ?? ""), String(f.get("senha") ?? ""));
  if ("erro" in r) return data(r, { status: 400 });
  return redirect(volta(request), { headers: { "Set-Cookie": r.cookie } });
}

export default function Entrar({ actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <TelaAcesso titulo="Área do cliente">
      <Form method="post" className="grid gap-6">
        <Campo rotulo="E-mail" name="email" type="email" required autoComplete="username" />
        <Campo rotulo="Senha" name="senha" type="password" required autoComplete="current-password" />
        <Aviso erro={actionData?.erro} escuro />
        <button className="btn mx-1" disabled={ocupado}>
          {ocupado ? "Entrando..." : "Entrar"}
        </button>
      </Form>
      <p>
        <Link to="/cliente/senha" className="ligacao">
          Esqueci a minha senha
        </Link>
      </p>
      <p className="text-nevoa">
        Ainda não é cliente? A conta é criada no fim do{" "}
        <Link to="/briefing" className="ligacao text-white">
          briefing
        </Link>
        .
      </p>
    </TelaAcesso>
  );
}
