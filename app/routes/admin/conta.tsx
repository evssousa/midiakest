// O acesso de quem está usando o painel: o que pode fazer, avisos, senha e confirmação em duas etapas.
import { data, Form, useNavigation } from "react-router";
import type { Route } from "./+types/conta";
import { renderSVG } from "uqr";
import { AvisosConta } from "~/components/Avisos";
import { DuasEtapas, type Preparo } from "~/components/DuasEtapas";
import { Aviso, Campo } from "~/components/Painel";
import { ACESSOS } from "~/lib/acessos";
import { exigir, loginBlocked, numeroDe, registerFail } from "~/lib/auth.server";
import { lerConfig } from "~/lib/db.server";
import { desligar2e, enderecoApp, EXIGIR, ligar2e, novoSegredo, tem2e, usar2e } from "~/lib/duasetapas.server";
import { anotar, trocarSenhaEquipe } from "~/lib/equipe.server";
import { SENHA_MIN } from "~/lib/pedidos";

export async function loader({ request }: Route.LoaderArgs) {
  const { id, nome, email, admin, acessos } = await exigir(request);
  const [ligada, obrigatoria] = await Promise.all([tem2e(id), lerConfig(EXIGIR)]);
  return { principal: id === null, nome, email, admin, acessos, ligada, obrigatoria: Boolean(obrigatoria) };
}

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request);
  const f = await request.formData();
  const acao = String(f.get("acao") ?? "");
  const r2 = (d: { erro?: string; preparo?: Preparo | null; codigos?: string[] | null }, status = 200) => data({ form: "2e", erro: "", preparo: null, codigos: null, ...d }, { status });
  const preparar = (segredo: string) => ({ segredo, qr: renderSVG(enderecoApp(segredo, eu.email), { border: 2 }) });
  if (acao === "2e-preparar") return r2({ preparo: preparar(novoSegredo()) });
  if (acao === "2e-ligar") {
    if (await tem2e(eu.id)) return r2({ erro: "Já está ligada." }, 400);
    const segredo = String(f.get("segredo") ?? "");
    if (!/^[A-Z2-7]{32}$/.test(segredo)) return r2({ erro: "Comece de novo." }, 400);
    const codigos = await ligar2e(eu.id, segredo, String(f.get("codigo") ?? ""));
    if (!codigos) return r2({ preparo: preparar(segredo), erro: "O código não confere. Digite o que aparece agora no aplicativo e veja se a hora do celular está automática." }, 400);
    await anotar(eu, "Ligou a confirmação em duas etapas", "/admin/conta");
    return r2({ codigos });
  }
  if (acao === "2e-desligar") {
    const chave = `2e:${numeroDe(eu)}`;
    if (loginBlocked(chave)) return r2({ erro: "Muitas tentativas. Espere 15 minutos." }, 400);
    if (await lerConfig(EXIGIR)) return r2({ erro: "A agência exige esta proteção." }, 400);
    if (!(await usar2e(eu.id, String(f.get("codigo") ?? "").slice(0, 30)))) {
      registerFail(chave);
      return r2({ erro: "Código incorreto." }, 400);
    }
    await desligar2e(eu.id);
    await anotar(eu, "Desligou a confirmação em duas etapas", "/admin/conta");
    return r2({});
  }
  if (eu.id === null) throw data(null, { status: 400 });
  const r = await trocarSenhaEquipe(request, eu.id, String(f.get("atual") ?? ""), String(f.get("nova") ?? ""));
  return "erro" in r ? data({ form: "senha", erro: r.erro, preparo: null, codigos: null }, { status: 400 }) : data({ form: "senha", erro: "", preparo: null, codigos: null }, { headers: { "Set-Cookie": r.cookie } });
}

export default function Conta({ loaderData, actionData }: Route.ComponentProps) {
  const { principal, nome, email, admin, acessos, ligada, obrigatoria } = loaderData;
  const senha = actionData?.form === "senha" ? actionData : undefined;
  const dois = actionData?.form === "2e" ? actionData : undefined;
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
          <Form key={senha && !senha.erro ? "nova" : "senha"} method="post" preventScrollReset className="grid max-w-[32rem] content-start gap-6">
            <h2 className="t3">Trocar a senha</h2>
            <Campo rotulo="Senha atual" name="atual" type="password" required autoComplete="current-password" />
            <Campo rotulo="Senha nova" name="nova" type="password" required minLength={SENHA_MIN} maxLength={200} autoComplete="new-password" ajuda="Os acessos em outros aparelhos serão encerrados." />
            <div className="flex flex-wrap items-center gap-5 pl-1">
              <button className="btn btn-preto" disabled={ocupado}>
                Trocar senha
              </button>
              <Aviso erro={ocupado ? "" : senha?.erro} ok={!ocupado && senha && "Senha trocada"} />
            </div>
          </Form>
        )}
        <DuasEtapas ligada={ligada} obrigatoria={obrigatoria} preparo={dois?.preparo ?? null} codigos={dois?.codigos ?? null} erro={ocupado ? "" : (dois?.erro ?? "")} />
        <AvisosConta lado="agencia" />
      </div>
    </>
  );
}
