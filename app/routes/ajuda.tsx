import { useEffect, useState } from "react";
import { data as resposta, Form, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/ajuda";
import { Assistente } from "~/components/Assistente";
import { Link } from "~/components/Elo";
import { Aviso, Campo } from "~/components/Painel";
import { Duvidas, Topo } from "~/components/ui";
import { USO } from "~/lib/ajuda";
import { caminhoConversa, conversaEmTexto, estadoAssistente } from "~/lib/assistente.server";
import { clientIp, sameOrigin } from "~/lib/auth.server";
import { clienteAtual } from "~/lib/cliente.server";
import { abrirChamado, abrirChamadoVisitante, assuntoDe } from "~/lib/conversa.server";
import { avisarAgencia, emailLigado } from "~/lib/email.server";
import { limite } from "~/lib/limite.server";
import { TEXTO_MAX } from "~/lib/pedidos";
import { seo } from "~/lib/seo";
import { DUVIDAS } from "~/lib/site";

export const meta = () => seo({ title: "Ajuda", path: "/ajuda", description: "Tire dúvidas sobre sites, formatos, pagamento e a área do cliente, ou mande uma mensagem para uma pessoa da Mídia Kest." });

export async function loader({ request }: Route.LoaderArgs) {
  const [estado, c] = await Promise.all([estadoAssistente(request), clienteAtual(request).catch(() => null)]);
  return { estado, cliente: c?.nome ?? null, email: emailLigado() };
}

const passou = limite(5, 3600_000);

export async function action({ request }: Route.ActionArgs) {
  const falha = (erro: string, status = 400) => resposta({ erro }, { status });
  if (!sameOrigin(request)) return falha("Abra a ajuda pelo site e envie de novo.", 403);
  if (Number(request.headers.get("content-length") ?? 0) > 50_000) return falha("A mensagem ficou grande demais. Encurte e envie de novo.", 413);
  const f = await request.formData();
  const s = (k: string) => String(f.get(k) ?? "");
  // Campo invisível para pessoas: se veio preenchido, é robô.
  if (s("apelido")) return redirect("/ajuda");
  try {
    const conversa = f.get("junto") === "on" ? await conversaEmTexto(request) : null;
    const texto = s("texto");
    const c = await clienteAtual(request);
    if (c) {
      const r = await abrirChamado(c.id, assuntoDe(texto), texto, null, conversa);
      if ("erro" in r) return falha(r.erro);
      void avisarAgencia(`Pedido de ajuda de ${c.nome}`, texto, `/admin/chamados/${r.id}`, "chamados");
      return redirect(`/cliente/ajuda/${r.id}`);
    }
    // O limite conta só o que seria gravado: errar o e-mail não gasta a vez.
    if (s("nome").trim() && s("email").trim() && texto.trim() && passou(clientIp(request))) return falha("Recebemos muitas mensagens seguidas. Espere uma hora e tente de novo.", 429);
    const r = await abrirChamadoVisitante({ nome: s("nome"), email: s("email"), texto, conversa });
    if ("erro" in r) return falha(r.erro);
    void avisarAgencia(`Mensagem nova de ${s("nome").trim()}`, texto, `/admin/chamados/${r.id}`, "chamados");
    return redirect(caminhoConversa(r.id));
  } catch (e) {
    console.error("[ajuda] não gravou:", (e as Error).message);
    return falha("A mensagem não foi gravada. Tente de novo em alguns minutos.", 500);
  }
}

/** A última conversa aberta neste navegador, para quem não guardou o endereço. */
const CHAVE = "mk_conversa";

export default function Ajuda({ loaderData, actionData }: Route.ComponentProps) {
  const { estado, cliente, email } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const [conversou, setConversou] = useState(estado.falas.length > 0);
  const [ultima, setUltima] = useState("");
  useEffect(() => {
    try {
      const u = localStorage.getItem(CHAVE) ?? "";
      if (/^\/conversa\/[\w-]+$/.test(u)) setUltima(u);
    } catch {
      // sem armazenamento: a pessoa usa o endereço que guardou
    }
  }, []);
  return (
    <>
      <Topo titulo="Como podemos ajudar?">
        O assistente responde na hora às dúvidas comuns. Se ele não resolver, escreva para uma pessoa da agência.
        {ultima && !cliente && (
          <p className="mt-5">
            <Link to={ultima} className="ligacao text-white">
              Continuar a minha conversa com a agência
            </Link>
          </p>
        )}
      </Topo>
      <div className="caixa faixa grid items-start gap-14 lg:grid-cols-2 lg:gap-20">
        <section className="min-w-0">
          <h2 className="t3 mb-5">Pergunte ao assistente</h2>
          <Assistente inicial={estado} aoConversar={() => setConversou(true)} className="h-[34rem] max-h-[85svh] border-2 border-preto" />
        </section>
        <section id="pessoa" className="min-w-0 scroll-mt-28">
          <h2 className="t3">Falar com uma pessoa</h2>
          <p className="mt-2 text-cinza">
            {cliente ? `Você está na sua conta, ${cliente.split(" ")[0]}. A resposta chega na área do cliente, em Ajuda.` : email ? "A resposta chega em uma página só sua, e avisamos por e-mail." : "A resposta chega em uma página só sua. O endereço aparece depois do envio: guarde para voltar e ler."}
          </p>
          <Form method="post" className="mt-6 grid gap-6">
            {!cliente && (
              <>
                <Campo rotulo="Nome" name="nome" required maxLength={120} autoComplete="name" />
                <Campo rotulo="E-mail" name="email" type="email" required maxLength={190} autoComplete="email" />
              </>
            )}
            <label>
              <span className="mb-2 block font-semibold">Mensagem</span>
              <textarea name="texto" required maxLength={TEXTO_MAX} rows={5} className="entrada" />
            </label>
            <input name="apelido" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
            {conversou && (
              <label className="flex items-start gap-3">
                <input type="checkbox" name="junto" defaultChecked className="mt-1 h-5 w-5 shrink-0 accent-verde-escuro" />
                Enviar junto a conversa com o assistente
              </label>
            )}
            <Aviso erro={actionData?.erro} />
            <button className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
              {ocupado ? "Enviando..." : "Enviar mensagem"}
            </button>
            <p className="text-[0.95rem] text-cinza">
              Usamos estes dados só para responder você. Veja a{" "}
              <Link to="/privacidade" className="ligacao">
                política de privacidade
              </Link>
              .
            </p>
          </Form>
        </section>
      </div>
      <section className="faixa bg-menta">
        <div className="caixa grid gap-14 lg:grid-cols-2 lg:gap-20">
          <div className="min-w-0">
            <h2 className="t2 mb-8">Antes de contratar</h2>
            <Duvidas itens={DUVIDAS} />
          </div>
          <div className="min-w-0">
            <h2 className="t2 mb-8">Na área do cliente</h2>
            <Duvidas itens={USO.filter((d) => /^\/cliente/.test(d.link ?? ""))} />
          </div>
        </div>
      </section>
    </>
  );
}
