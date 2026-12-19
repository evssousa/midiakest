// O acesso de quem está usando o painel: o que pode fazer e a troca de senha.
import { data, Form, useNavigation } from "react-router";
import type { Route } from "./+types/conta";
import { Aviso, Campo } from "~/components/Painel";
import { ACESSOS } from "~/lib/acessos";
import { exigir } from "~/lib/auth.server";
import { trocarSenhaEquipe } from "~/lib/equipe.server";
import { SENHA_MIN } from "~/lib/pedidos";

export async function loader({ request }: Route.LoaderArgs) {
  const { id, nome, email, admin, acessos } = await exigir(request);
  return { principal: id === null, nome, email, admin, acessos };
}

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request);
  if (eu.id === null) throw data(null, { status: 400 });
  const f = await request.formData();
  const r = await trocarSenhaEquipe(request, eu.id, String(f.get("atual") ?? ""), String(f.get("nova") ?? ""));
  return "erro" in r ? data({ erro: r.erro }, { status: 400 }) : data({ erro: "" }, { headers: { "Set-Cookie": r.cookie } });
}

export default function Conta({ loaderData, actionData }: Route.ComponentProps) {
  const { principal, nome, email, admin, acessos } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  return (
    <>
      <h1 className="t2 break-words">{nome || "Conta principal"}</h1>
      <p className="mt-3 break-all text-cinza">{email}</p>
      <div className="mt-10 grid gap-14 lg:grid-cols-2">
        <section>
          <h2 className="t3">O que você pode fazer</h2>
          {admin ? (
            <p className="mt-4">Tudo no painel, inclusive cuidar da equipe.</p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {acessos.map((a) => (
                <li key={a}>
                  <span className="block font-medium">{ACESSOS[a].l}</span>
                  <span className="block text-[0.95rem] text-cinza">{ACESSOS[a].d}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        {principal ? (
          <p className="max-w-[32rem] self-start bg-menta p-6">A senha da conta principal fica nas variáveis do servidor e não muda por aqui.</p>
        ) : (
          <Form key={actionData && !actionData.erro ? "nova" : "senha"} method="post" className="grid max-w-[32rem] content-start gap-6">
            <h2 className="t3">Trocar a senha</h2>
            <Campo rotulo="Senha atual" name="atual" type="password" required autoComplete="current-password" />
            <Campo rotulo="Senha nova" name="nova" type="password" required minLength={SENHA_MIN} maxLength={200} autoComplete="new-password" ajuda="Os acessos em outros aparelhos serão encerrados." />
            <div className="flex flex-wrap items-center gap-5 pl-1">
              <button className="btn btn-preto" disabled={ocupado}>
                Trocar senha
              </button>
              <Aviso erro={ocupado ? "" : actionData?.erro} ok={!ocupado && actionData && "Senha trocada"} />
            </div>
          </Form>
        )}
      </div>
    </>
  );
}
