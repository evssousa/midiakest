// Liga um pedido a uma conta. O link nasce no fim do briefing ou no painel da agência e só funciona uma vez.
import { data, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/convite";
import { Aviso, Campo, TelaAcesso } from "~/components/Painel";
import { clienteAtual, criarConta, exigirOrigem, lerConvite, ligarPedido } from "~/lib/cliente.server";
import { erroConta, SENHA_MIN } from "~/lib/pedidos";

export const meta = () => [{ title: "Criar a conta | Mídia Kest" }, { name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" }];

export async function loader({ request, params }: Route.LoaderArgs) {
  const [convite, cliente] = await Promise.all([lerConvite(params.token), clienteAtual(request)]);
  return { convite: convite && { protocolo: convite.protocolo, empresa: convite.empresa, nome: convite.nome, email: convite.email }, cliente: cliente && { nome: cliente.nome, email: cliente.email } };
}

export async function action({ request, params }: Route.ActionArgs) {
  exigirOrigem(request);
  const c = await lerConvite(params.token);
  if (!c) return data({ erro: "Este link já foi usado ou venceu.", existe: false }, { status: 400 });
  const destino = `/cliente/pedido/${c.protocolo}`;
  const cliente = await clienteAtual(request);
  if (cliente) {
    await ligarPedido(c.briefingId, cliente.id);
    return redirect(destino);
  }
  const f = await request.formData();
  const s = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  const conta = { nome: s("nome", 120), email: s("email", 190), senha: String(f.get("senha") ?? "") };
  const erro = erroConta(conta);
  if (erro) return data({ erro, existe: false }, { status: 400 });
  const r = await criarConta({ ...conta, whatsapp: c.whatsapp });
  if ("existe" in r) return data({ erro: "Já existe uma conta com este e-mail. Entre com a sua senha para juntar o pedido a ela.", existe: true }, { status: 400 });
  await ligarPedido(c.briefingId, r.id);
  return redirect(destino, { headers: { "Set-Cookie": r.cookie } });
}

export default function Convite({ loaderData, actionData, params }: Route.ComponentProps) {
  const { convite, cliente } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const entrar = `/cliente/entrar?volta=${encodeURIComponent(`/cliente/convite/${params.token}`)}`;
  if (!convite)
    return (
      <TelaAcesso titulo="Este link não vale mais">
        <p className="text-nevoa">Ele já foi usado ou passou do prazo. Se você já criou a conta, é só entrar. Se não, peça um link novo para a gente.</p>
        <Link to="/cliente" className="btn mx-1 justify-self-start">
          Entrar
        </Link>
      </TelaAcesso>
    );
  if (cliente)
    return (
      <TelaAcesso titulo="Juntar à sua conta">
        <p className="text-nevoa">
          O pedido {convite.protocolo}, de {convite.empresa}, vai para a conta {cliente.email}.
        </p>
        <Form method="post">
          <button className="btn mx-1" disabled={ocupado}>
            Juntar pedido
          </button>
        </Form>
        <Aviso erro={actionData?.erro} escuro />
      </TelaAcesso>
    );
  return (
    <TelaAcesso titulo="Crie a sua conta">
      <p className="text-nevoa">
        Com ela você acompanha o pedido {convite.protocolo}, de {convite.empresa}, e fala com a gente.
      </p>
      <Form method="post" className="grid gap-6">
        <Campo rotulo="Nome" name="nome" defaultValue={convite.nome} required maxLength={120} autoComplete="name" />
        <Campo rotulo="E-mail" name="email" type="email" defaultValue={convite.email} required maxLength={190} autoComplete="username" />
        <Campo rotulo="Crie uma senha" name="senha" type="password" required minLength={SENHA_MIN} maxLength={200} autoComplete="new-password" ajuda={`Pelo menos ${SENHA_MIN} caracteres.`} />
        <Aviso erro={actionData?.erro} escuro />
        {actionData?.existe ? (
          <Link to={entrar} className="btn mx-1">
            Entrar e juntar o pedido
          </Link>
        ) : (
          <button className="btn mx-1" disabled={ocupado}>
            {ocupado ? "Criando..." : "Criar conta"}
          </button>
        )}
      </Form>
      {!actionData?.existe && (
        <p className="text-nevoa">
          Já tem conta?{" "}
          <Link to={entrar} className="ligacao text-white">
            Entre para juntar este pedido
          </Link>
        </p>
      )}
    </TelaAcesso>
  );
}
