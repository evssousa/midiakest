import { data, Form, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/login";
import { Logo } from "~/components/ui";
import { adminConfig, login, sameOrigin } from "~/lib/auth.server";

export const meta = () => [{ title: "Entrar | Painel Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export function loader() {
  const { ready, problems } = adminConfig();
  return { ready, problems };
}

export async function action({ request }: Route.ActionArgs) {
  if (!sameOrigin(request)) throw new Response("Origem inválida", { status: 403 });
  const f = await request.formData();
  const res = await login(request, String(f.get("email") ?? ""), String(f.get("senha") ?? ""));
  if (!res.ok) return data({ erro: res.error }, { status: 400 });
  return redirect("/admin", { headers: { "Set-Cookie": res.cookie } });
}

export default function Login({ loaderData, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <div className="escuro grid min-h-screen place-items-center px-5">
      <div className="w-full max-w-sm">
        <Logo entra />
        <h1 className="sr-only">Entrar no painel</h1>
        {loaderData.ready ? (
          <Form method="post" className="mt-10 grid gap-6">
            <label>
              <span className="mb-2 block font-bold">E-mail</span>
              <input name="email" type="email" required autoComplete="username" className="entrada" />
            </label>
            <label>
              <span className="mb-2 block font-bold">Senha</span>
              <input name="senha" type="password" required autoComplete="current-password" className="entrada" />
            </label>
            {actionData?.erro && (
              <p role="alert" className="font-semibold text-[#ffb4ab]">
                {actionData.erro}
              </p>
            )}
            <button className="btn mx-1" disabled={ocupado}>
              {ocupado ? "Entrando..." : "Entrar"}
            </button>
          </Form>
        ) : (
          <div className="mt-10 text-nevoa">
            <p>O painel ainda não foi configurado. Cadastre as variáveis de ambiente (use npm run admin:hash):</p>
            <ul className="mt-4 list-disc pl-5">
              {loaderData.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
