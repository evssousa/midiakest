import { data as resposta, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/clientes";
import { Copiar } from "~/components/Contratacao";
import { BotaoZap } from "~/components/Zap";
import { pedeAntes } from "~/components/Pergunta";
import { conferir, exigir } from "~/lib/auth.server";
import { anotar } from "~/lib/equipe.server";
import { apagarCliente, linkSenha, listarClientes } from "~/lib/cliente.server";
import { data } from "~/lib/datas";
import { absoluteUrl } from "~/lib/site";
import { zapPara, zapSenha } from "~/lib/zap";

export async function loader({ request }: Route.LoaderArgs) {
  const { acessos } = await exigir(request, "clientes");
  return { clientes: await listarClientes(), apaga: acessos.includes("apagar") };
}

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request, "clientes");
  const f = await request.formData();
  const id = Number(f.get("id")) || 0;
  const c = (await listarClientes()).find((x) => x.id === id);
  if (!c) throw resposta(null, { status: 404 });
  if (f.get("acao") === "apagar") {
    conferir(eu, "apagar");
    await apagarCliente(id);
    await anotar(eu, `Apagou a conta de ${c.nome}`, "/admin/clientes");
    return { id, link: "", zap: "" };
  }
  await anotar(eu, `Gerou um link de senha nova para ${c.nome}`, "/admin/clientes");
  const link = absoluteUrl(await linkSenha(id));
  return { id, link, zap: zapPara(c.whatsapp, zapSenha(c.nome, link)) };
}

export default function Clientes({ loaderData, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h1 className="t2">Clientes</h1>
        <Link to="/admin/depoimentos" className="ligacao inline-block py-2.5">
          Depoimentos
        </Link>
      </div>
      {loaderData.clientes.length === 0 ? (
        <p className="lide mt-8 text-cinza">Ninguém criou conta ainda. O convite aparece no fim do briefing, e você também pode gerar um link em cada pedido, na parte Cliente.</p>
      ) : (
        <ul className="mt-8 border-t-2 border-preto">
          {loaderData.clientes.map((c) => (
            <li key={c.id} className="grid gap-x-6 gap-y-3 border-b border-linha py-5 md:grid-cols-[1.4fr_1fr_auto] md:items-center md:px-3">
              <div className="min-w-0">
                <p className="text-lg font-semibold break-words">{c.nome}</p>
                <p className="break-all text-cinza">{c.email}</p>
              </div>
              <p className="text-cinza">
                {c.pedidos === 1 ? "1 pedido" : `${c.pedidos} pedidos`}, desde {data(c.criadoEm)}
              </p>
              <Form method="post" preventScrollReset className="flex flex-wrap gap-x-6">
                <input type="hidden" name="id" value={c.id} />
                <button name="acao" value="senha" className="ligacao py-2" disabled={ocupado}>
                  Link para nova senha
                </button>
                {loaderData.apaga && (
                  <button name="acao" value="apagar" className="py-2 font-semibold text-erro underline underline-offset-4" disabled={ocupado} onClick={pedeAntes({ titulo: `Apagar a conta de ${c.nome}?`, texto: "Os pedidos de ajuda somem junto. Os pedidos de site continuam no painel. Não dá para desfazer.", sim: "Apagar a conta" })}>
                    Apagar conta
                  </button>
                )}
              </Form>
              {actionData?.id === c.id && actionData.link && (
                <div className="grid gap-5 border-2 border-preto p-6 md:col-span-3">
                  <BotaoZap endereco={actionData.zap} className="mx-1 justify-self-start">
                    Enviar pelo WhatsApp
                  </BotaoZap>
                  <Copiar rotulo="Ou copie o link. Vale 24 horas e só funciona uma vez." texto={actionData.link} botao="Copiar link" />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
