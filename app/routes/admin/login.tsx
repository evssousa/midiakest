import { data, Form, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/login";
import { Logo } from "~/components/ui";
import { adminConfig, confirmarCodigo, esperaCodigo, login, sameOrigin } from "~/lib/auth.server";

export const meta = () => [{ title: "Entrar | Painel Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }];

export async function loader({ request }: Route.LoaderArgs) {
  const { ready, problems } = adminConfig();
  return { ready, problems, codigo: ready && !new URL(request.url).searchParams.has("outra") && (await esperaCodigo(request)) };
}

export async function action({ request }: Route.ActionArgs) {
  if (!sameOrigin(request)) throw new Response("Origem inválida", { status: 403 });
  const f = await request.formData();
  if (f.get("acao") === "codigo") {
    const r = await confirmarCodigo(request, String(f.get("codigo") ?? "").slice(0, 30));
    return r.ok ? redirect("/admin", { headers: { "Set-Cookie": r.cookie } }) : data({ erro: r.error }, { status: 400 });
  }
  const res = await login(request, String(f.get("email") ?? ""), String(f.get("senha") ?? ""));
  if (!res.ok) return data({ erro: res.error }, { status: 400 });
  return redirect(res.codigo ? "/admin/login" : "/admin", { headers: { "Set-Cookie": res.cookie } });
}

export default function Login({ loaderData, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <div className="escuro grid min-h-screen place-items-center px-5">
      <div className="w-full max-w-sm">
        <Logo entra />
        <h1 className="sr-only">Entrar no painel</h1>
        {loaderData.codigo ? (
          <Form key="codigo" method="post" className="mt-10 grid gap-6">
            <input type="hidden" name="acao" value="codigo" />
            <label>
              <span className="mb-2 block font-bold">Código do aplicativo</span>
              <input name="codigo" required autoFocus autoComplete="one-time-code" inputMode="text" maxLength={12} aria-describedby="codigo-ajuda" className="entrada" />
              <span id="codigo-ajuda" className="mt-1.5 block text-[0.95rem] text-nevoa">
                Os 6 números que aparecem no aplicativo autenticador. Sem o celular, use um dos códigos de emergência.
              </span>
            </label>
            {actionData?.erro && (
              <p role="alert" className="font-semibold text-[#ffb4ab]">
                {actionData.erro}
              </p>
            )}
            <button className="btn mx-1" disabled={ocupado}>
              {ocupado ? "Conferindo..." : "Entrar"}
            </button>
            <a href="/admin/login?outra=1" className="ligacao justify-self-start">
              Entrar com outra conta
            </a>
          </Form>
        ) : loaderData.ready ? (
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
