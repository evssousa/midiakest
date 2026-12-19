// Conversa de quem não tem conta com a agência. Quem tem o endereço lê e responde.
import { useEffect, useState } from "react";
import { data as resposta, Form, useLocation } from "react-router";
import type { Route } from "./+types/conversa";
import { Link } from "~/components/Elo";
import { Avaliar } from "~/components/Avaliar";
import { Conversa } from "~/components/Painel";
import { caminhoConversa, idDaConversa } from "~/lib/assistente.server";
import { sameOrigin } from "~/lib/auth.server";
import { avaliarChamado, chamadoDoVisitante, escrever, lerMensagens, mudarChamado } from "~/lib/conversa.server";
import { avisarAgencia, emailLigado } from "~/lib/email.server";
import { CHAMADO } from "~/lib/pedidos";

export const meta = () => [{ title: "Sua conversa | Mídia Kest" }, { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" }];

async function pegar(token: string) {
  const id = idDaConversa(token);
  const h = id && (await chamadoDoVisitante(id));
  if (!h) throw resposta(null, { status: 404 });
  return h;
}

export async function loader({ params }: Route.LoaderArgs) {
  const h = await pegar(params.token);
  return { assunto: h.assunto, status: h.status, nota: h.nota, mensagens: await lerMensagens({ chamado: h.id }, "cliente"), avisa: emailLigado() ? h.email : "", caminho: caminhoConversa(h.id) };
}

export async function action({ request, params }: Route.ActionArgs) {
  if (!sameOrigin(request)) throw resposta(null, { status: 403 });
  const h = await pegar(params.token);
  const f = await request.formData();
  if (f.get("acao") === "resolver") {
    await mudarChamado(h.id, "resolvido");
    return { erro: null };
  }
  if (f.get("acao") === "avaliar") return { erro: (await avaliarChamado(h.id, Number(f.get("nota")), String(f.get("texto") ?? ""))) ? null : "Escolha uma nota de 1 a 5." };
  const texto = String(f.get("texto") ?? "");
  const erro = await escrever({ chamado: h.id }, "cliente", texto);
  if (erro) return resposta({ erro }, { status: 400 });
  void avisarAgencia(`Mensagem de ${h.cliente}`, texto, `/admin/chamados/${h.id}`, "chamados", h.responsavel);
  return { erro: null };
}

export default function ConversaVisitante({ loaderData }: Route.ComponentProps) {
  const { assunto, status, nota, mensagens, avisa, caminho } = loaderData;
  const { pathname } = useLocation();
  const [copiado, setCopiado] = useState<"" | "sim" | "nao">("");
  useEffect(() => {
    try {
      localStorage.setItem("mk_conversa", caminho);
    } catch {
      // sem armazenamento: vale o endereço copiado
    }
  }, [caminho]);
  const copiar = () =>
    navigator.clipboard.writeText(location.origin + pathname).then(
      () => setCopiado("sim"),
      () => setCopiado("nao"),
    );
  return (
    <div className="caixa max-w-[60rem] py-16">
      <h1 className="text-[clamp(2rem,4vw,3.2rem)] break-words">{assunto}</h1>
      <p className="mt-3 text-cinza">{CHAMADO[status]}</p>
      <div className="mt-8 mb-10 grid justify-items-start gap-4 bg-menta p-6">
        <p>
          <strong>Guarde o endereço desta página.</strong> A resposta da agência aparece aqui{avisa ? `, e avisamos em ${avisa}` : ""}. Quem tem o endereço consegue ler a conversa: não compartilhe.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" className="btn btn-preto btn-p ml-1" onClick={copiar}>
            Copiar o endereço
          </button>
          <p role="status" className="font-semibold empty:hidden">
            {copiado === "sim" ? "Endereço copiado" : copiado ? "Não foi possível copiar. Copie da barra do navegador." : ""}
          </p>
        </div>
      </div>
      {status === "resolvido" && <Avaliar nota={nota} />}
      <Conversa mensagens={mensagens} eu="cliente" outro="Mídia Kest" vazio="" rotulo={status === "resolvido" ? "Escrever e reabrir a conversa" : "Escrever mais"} />
      <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-2">
        {status !== "resolvido" && (
          <Form method="post">
            <button name="acao" value="resolver" className="ligacao py-2">
              Já resolvi, encerrar
            </button>
          </Form>
        )}
        <Link to="/ajuda" className="ligacao py-2">
          Voltar para Ajuda
        </Link>
      </div>
    </div>
  );
}
