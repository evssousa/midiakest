import { data, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/conta";
import { AvisosConta } from "~/components/Avisos";
import { Aviso, Campo, Sair } from "~/components/Painel";
import { atualizarConta, exigirCliente, trocarSenha } from "~/lib/cliente.server";
import { erroConta, SENHA_MIN } from "~/lib/pedidos";
import { FalarCom } from "~/components/FalarCom";

export async function loader({ request }: Route.LoaderArgs) {
  const { nome, email, whatsapp } = await exigirCliente(request);
  return { nome, email, whatsapp };
}

export async function action({ request }: Route.ActionArgs) {
  const c = await exigirCliente(request);
  const f = await request.formData();
  if (f.get("acao") === "senha") {
    const nova = String(f.get("nova") ?? "");
    const erro = erroConta({ senha: nova });
    const r = erro ? { erro } : await trocarSenha(request, c.id, String(f.get("atual") ?? ""), nova);
    if ("erro" in r) return data({ form: "senha", erro: r.erro }, { status: 400 });
    return data({ form: "senha", erro: "" }, { headers: { "Set-Cookie": r.cookie } });
  }
  const nome = String(f.get("nome") ?? "").trim().slice(0, 120);
  const erro = erroConta({ nome });
  if (erro) return data({ form: "dados", erro }, { status: 400 });
  await atualizarConta(c.id, nome, String(f.get("whatsapp") ?? "").trim().slice(0, 40));
  return data({ form: "dados", erro: "" });
}

export default function Conta({ loaderData, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  const de = (form: string) => (!ocupado && actionData?.form === form ? { erro: actionData.erro, ok: "Salvo" } : {});
  return (
    <div className="caixa py-12">
      <h1 className="t2">Conta</h1>
      <div className="mt-10 grid gap-14 lg:grid-cols-2">
        <Form method="post" className="grid max-w-[32rem] content-start gap-6">
          <h2 className="t3">Seus dados</h2>
          <Campo rotulo="Nome" name="nome" defaultValue={loaderData.nome} required maxLength={120} autoComplete="name" />
          <Campo rotulo="Telefone (opcional)" name="whatsapp" type="tel" defaultValue={loaderData.whatsapp} maxLength={40} autoComplete="tel" />
          <p className="text-cinza">
            E-mail de acesso: <strong className="break-all text-preto">{loaderData.email}</strong>. Para trocar, peça em Ajuda.
          </p>
          <div className="flex items-center gap-5 pl-1">
            <button className="btn btn-preto" disabled={ocupado}>
              Salvar dados
            </button>
            <Aviso {...de("dados")} />
          </div>
        </Form>
        <Form key={actionData?.form === "senha" && !actionData.erro ? "nova" : "senha"} method="post" className="grid max-w-[32rem] content-start gap-6">
          <h2 className="t3">Trocar a senha</h2>
          <input type="hidden" name="acao" value="senha" />
          <Campo rotulo="Senha atual" name="atual" type="password" required autoComplete="current-password" />
          <Campo rotulo="Senha nova" name="nova" type="password" required minLength={SENHA_MIN} maxLength={200} autoComplete="new-password" ajuda="Os acessos em outros aparelhos serão encerrados." />
          <div className="flex flex-wrap items-center gap-5 pl-1">
            <button className="btn btn-preto" disabled={ocupado}>
              Trocar senha
            </button>
            <Aviso {...de("senha")} />
          </div>
        </Form>
        <AvisosConta lado="cliente" />
      </div>
      <div className="mt-14 grid gap-4 border-t-2 border-preto px-1 pt-8 md:hidden">
        <Link to="/" className="btn btn-linha">
          Ver o site da Mídia Kest
        </Link>
        <Sair sair="/cliente/sair" className="btn btn-preto w-full" />
      </div>
      <p className="mt-14 max-w-[44rem] border-t border-linha pt-6 text-cinza">
        Para receber uma cópia dos seus dados ou apagar a conta, escreva para{" "}
        <FalarCom />
        .
      </p>
    </div>
  );
}
