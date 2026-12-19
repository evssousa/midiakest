import { useState } from "react";
import { data as resposta, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/ajuda";
import { Assistente } from "~/components/Assistente";
import { CampoArquivos } from "~/components/Arquivos";
import { Aviso, Campo, Novas } from "~/components/Painel";
import { Duvidas } from "~/components/ui";
import { arquivosDo, ENVIO_GRANDE, lerFormulario } from "~/lib/arquivos.server";
import { conversaEmTexto, estadoAssistente } from "~/lib/assistente.server";
import { exigirCliente } from "~/lib/cliente.server";
import { abrirChamado, chamadosDoCliente, idDoPedido, pedidosDoCliente } from "~/lib/conversa.server";
import { data } from "~/lib/datas";
import { avisarAgencia } from "~/lib/email.server";
import { CHAMADO } from "~/lib/pedidos";
import { DUVIDAS } from "~/lib/site";

export async function loader({ request }: Route.LoaderArgs) {
  const c = await exigirCliente(request);
  const [chamados, pedidos, estado] = await Promise.all([chamadosDoCliente(c.id), pedidosDoCliente(c.id), estadoAssistente(request)]);
  return { estado, chamados: chamados.map(({ id, assunto, status, novas, atualizadoEm, empresa }) => ({ id, assunto, status, novas, atualizadoEm, empresa })), pedidos: pedidos.map(({ protocolo, empresa }) => ({ protocolo, empresa })) };
}

export async function action({ request }: Route.ActionArgs) {
  const c = await exigirCliente(request);
  const f = await lerFormulario(request);
  if (!f) return resposta({ erro: ENVIO_GRANDE }, { status: 413 });
  const protocolo = String(f.get("pedido") ?? "");
  const texto = String(f.get("texto") ?? "");
  const r = await abrirChamado(c.id, String(f.get("assunto") ?? ""), texto, protocolo ? await idDoPedido(protocolo, c.id) : null, f.get("junto") === "on" ? await conversaEmTexto(request) : null, arquivosDo(f));
  if ("erro" in r) return resposta(r, { status: 400 });
  void avisarAgencia(`Chamado novo de ${c.nome}`, texto, `/admin/chamados/${r.id}`, "chamados");
  return redirect(`/cliente/ajuda/${r.id}`);
}

export default function Ajuda({ loaderData, actionData }: Route.ComponentProps) {
  const { chamados, pedidos, estado } = loaderData;
  const [conversou, setConversou] = useState(estado.falas.length > 0);
  const ocupado = useNavigation().state !== "idle";
  return (
    <div className="caixa py-12">
      <h1 className="t2">Ajuda</h1>
      <div className="mt-10 grid gap-14 lg:grid-cols-[1.2fr_1fr]">
        <div className="grid min-w-0 content-start gap-14">
          <section>
            <h2 className="t3 mb-4">Pergunte ao assistente</h2>
            <Assistente inicial={estado} cliente aoConversar={() => setConversou(true)} className="h-[34rem] max-h-[85svh] border-2 border-preto" />
          </section>
          <section id="pessoa" className="scroll-mt-6">
            <h2 className="t3">Falar com uma pessoa</h2>
            <p className="mt-2 text-cinza">Conte o que aconteceu e abrimos um chamado. A resposta chega nesta página.</p>
            <Form method="post" encType="multipart/form-data" className="mt-6 grid gap-6">
              <Campo rotulo="Assunto" name="assunto" required maxLength={160} placeholder="Ex.: o formulário não envia" />
              {pedidos.length > 0 && (
                <label>
                  <span className="mb-2 block font-semibold">Sobre qual projeto?</span>
                  <select name="pedido" className="entrada" defaultValue={pedidos.length === 1 ? pedidos[0].protocolo : ""}>
                    <option value="">Nenhum em especial</option>
                    {pedidos.map((p) => (
                      <option key={p.protocolo} value={p.protocolo}>
                        {p.empresa} ({p.protocolo})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                <span className="mb-2 block font-semibold">O que está acontecendo?</span>
                <textarea name="texto" required maxLength={4000} rows={5} className="entrada" placeholder="Em qual página, o que você fez e o que apareceu" />
              </label>
              <CampoArquivos />
              {conversou && (
                <label className="flex items-start gap-3">
                  <input type="checkbox" name="junto" defaultChecked className="mt-1 h-5 w-5 shrink-0 accent-verde-escuro" />
                  Enviar junto a conversa com o assistente
                </label>
              )}
              <Aviso erro={actionData?.erro} />
              <button className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
                Enviar chamado
              </button>
            </Form>
          </section>
        </div>
        <div className="grid min-w-0 content-start gap-14">
          <section>
            <h2 className="t3">Seus chamados</h2>
            {chamados.length === 0 ? (
              <p className="mt-3 text-cinza">Você ainda não abriu nenhum.</p>
            ) : (
              <ul className="mt-4 border-t-2 border-preto">
                {chamados.map((h) => (
                  <li key={h.id} className="border-b border-linha">
                    <Link to={`/cliente/ajuda/${h.id}`} className="block py-4 hover:bg-menta">
                      <span className="flex items-center gap-3 font-semibold break-words">
                        {h.assunto}
                        {h.novas > 0 && <Novas n={h.novas} rotulo="respostas novas" />}
                      </span>
                      <span className="text-cinza">
                        {CHAMADO[h.status]}, {data(h.atualizadoEm)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="t3 mb-3">Dúvidas comuns</h2>
            <Duvidas itens={DUVIDAS} />
          </section>
        </div>
      </div>
    </div>
  );
}
