// O termo de trabalho do pedido: dados de quem contrata, leitura, assinatura e, depois, a cópia assinada.
import { data as resposta, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/contrato";
import { ProvaAssinatura, TextoContrato } from "~/components/Contratacao";
import { Aviso, Campo } from "~/components/Painel";
import { clientIp } from "~/lib/auth.server";
import { conferirSenha, exigirCliente } from "~/lib/cliente.server";
import { assinar, contratoDe, contratoParaAssinar, dadosLegais, gravarDadosLegais, lerContratacao } from "~/lib/contratacao.server";
import { idDoPedido } from "~/lib/conversa.server";
import { avisarAgencia, avisarCliente } from "~/lib/email.server";
import { documentoLegivel, lerDocumento } from "~/lib/financeiro";
import { pegarBriefing } from "~/lib/store.server";

async function meuPedido(request: Request, protocolo: string) {
  const cliente = await exigirCliente(request);
  const id = await idDoPedido(protocolo, cliente.id);
  const b = id && (await pegarBriefing(id));
  if (!b) throw resposta(null, { status: 404 });
  return { cliente, b };
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { cliente, b } = await meuPedido(request, params.protocolo);
  const base = { protocolo: b.protocolo, empresa: b.empresa };
  const assinado = await contratoDe(b.id);
  if (assinado) {
    const { texto, hash, nome, documento, email, ip, navegador, assinadoEm } = assinado;
    return { ...base, passo: "assinado" as const, texto, prova: { hash, nome, documento, email, ip, navegador, assinadoEm } };
  }
  if (b.status !== "assinatura" || !(await lerContratacao()).liberado) throw redirect(`/cliente/pedido/${b.protocolo}`);
  const [dados, pronto] = await Promise.all([dadosLegais(cliente.id), contratoParaAssinar(b, cliente)]);
  if (pronto && !new URL(request.url).searchParams.has("dados")) return { ...base, passo: "ler" as const, texto: pronto.texto, hash: pronto.hash, nome: pronto.dados.nome };
  return { ...base, passo: "dados" as const, dados: dados ?? { nome: cliente.nome, documento: "", endereco: "" } };
}

export async function action({ request, params }: Route.ActionArgs) {
  const { cliente, b } = await meuPedido(request, params.protocolo);
  const f = await request.formData();
  const s = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  const ruim = (erro: string) => resposta({ erro }, { status: 400 });

  if (f.get("acao") === "dados") {
    const documento = lerDocumento(s("documento", 30));
    const dados = { nome: s("nome", 160), endereco: s("endereco", 300) };
    if (!dados.nome) return ruim("Escreva o nome completo ou a razão social.");
    if (!documento) return ruim("Este CPF ou CNPJ não confere. Veja os números.");
    if (dados.endereco.length < 10) return ruim("Escreva o endereço completo, com cidade e estado.");
    await gravarDadosLegais(cliente.id, { ...dados, documento });
    return redirect(`/cliente/pedido/${b.protocolo}/termo`);
  }
  if (f.get("acao") === "assinar") {
    if (f.get("aceite") !== "on") return ruim("Marque que você leu e concorda com o termo.");
    const senha = await conferirSenha(request, cliente.id, String(f.get("senha") ?? ""));
    if (senha) return ruim(senha);
    const erro = await assinar(b, cliente, s("hash", 64), { ip: clientIp(request), navegador: request.headers.get("user-agent") ?? "" });
    // Sem código de erro: assim o React Router busca de novo e mostra o texto atual.
    if (erro) return { erro };
    void avisarAgencia(`Termo assinado: ${b.protocolo}`, `${b.empresa} assinou o termo de trabalho.`, `/admin/briefing/${b.id}/contratacao`, "financeiro");
    void avisarCliente({ email: cliente.email, clienteId: cliente.id }, `Termo assinado: ${b.protocolo}`, "O termo está assinado. A cópia fica na sua área, junto com a primeira parcela.", `/cliente/pedido/${b.protocolo}`);
    return redirect(`/cliente/pedido/${b.protocolo}`);
  }
  throw resposta(null, { status: 400 });
}

export default function TelaContrato({ loaderData: d, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  const erro = ocupado ? "" : actionData?.erro;
  return (
    <div className="caixa py-12">
      <Link to={`/cliente/pedido/${d.protocolo}`} className="ligacao -my-2.5 inline-block py-2.5 print:hidden">
        Voltar para o pedido
      </Link>
      <h1 className="t2 mt-6">{d.passo === "dados" ? "Seus dados para o termo" : "Termo de trabalho"}</h1>
      <p className="mt-3 mb-10 break-words text-cinza">
        {d.empresa}, protocolo {d.protocolo}
      </p>

      {d.passo === "dados" && (
        <Form method="post" className="grid max-w-[36rem] gap-6" noValidate>
          <p>Estes dados identificam quem está contratando. Se o site é de uma empresa, use os dados dela.</p>
          <Campo rotulo="Nome completo ou razão social" name="nome" defaultValue={d.dados.nome} maxLength={160} autoComplete="name" />
          <Campo rotulo="CPF ou CNPJ" name="documento" defaultValue={d.dados.documento && documentoLegivel(d.dados.documento).replace(/^\w+ /, "")} maxLength={30} autoComplete="off" />
          <Campo rotulo="Endereço completo" name="endereco" defaultValue={d.dados.endereco} maxLength={300} autoComplete="street-address" ajuda="Rua, número, bairro, cidade, estado e CEP." />
          <Aviso erro={erro} />
          <button name="acao" value="dados" className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
            Continuar para o termo
          </button>
        </Form>
      )}

      {d.passo === "ler" && (
        <>
          {/* Fora do texto assinado: só explica a palavra. */}
          <p className="mb-8 max-w-[46rem] border-l-4 border-verde pl-4">Neste termo, "protótipo" é a prévia do seu site: a versão que você vê e aprova antes da entrega.</p>
          <TextoContrato texto={d.texto} />
          <Form key={d.hash} method="post" className="mt-12 grid max-w-[46rem] gap-6 bg-verde p-[clamp(1.5rem,3vw,2.5rem)] print:hidden" noValidate>
            <h2 className="t3">Assinar</h2>
            <p>
              Você assina como <strong>{d.nome}</strong>. Guardamos o texto acima, a data e a hora, a sua conta, o endereço IP e o navegador como prova da assinatura.{" "}
              <Link to="?dados=1" className="font-semibold underline underline-offset-4">
                Corrigir os dados
              </Link>
            </p>
            <input type="hidden" name="hash" value={d.hash} />
            <label className="flex items-start gap-3 font-semibold">
              <input type="checkbox" name="aceite" className="mt-1 h-5 w-5 shrink-0 accent-preto" />
              Li o termo inteiro e concordo com ele.
            </label>
            <Campo rotulo="Confirme a senha da sua conta" name="senha" type="password" maxLength={200} autoComplete="current-password" />
            <Aviso erro={erro} />
            <button name="acao" value="assinar" className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
              {ocupado ? "Assinando..." : "Assinar o termo"}
            </button>
          </Form>
        </>
      )}

      {d.passo === "assinado" && (
        <>
          <button type="button" className="btn btn-preto mb-10 ml-1 print:hidden" onClick={() => window.print()}>
            Imprimir ou salvar em PDF
          </button>
          <TextoContrato texto={d.texto} />
          <ProvaAssinatura c={d.prova} />
        </>
      )}
    </div>
  );
}
