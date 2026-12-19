// Um arquivo de uma conversa. Só abre para o dono da conversa ou para quem, na agência, pode ler aquela conversa.
import type { Route } from "./+types/arquivo";
import { bytesDoArquivo, donoDoArquivo } from "~/lib/arquivos.server";
import { numeroDe, quemE } from "~/lib/auth.server";
import { clienteAtual } from "~/lib/cliente.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  const id = Number(params.id) || 0;
  const a = await donoDoArquivo(id);
  const nao = () => new Response("Arquivo não encontrado", { status: 404 });
  if (!a) return nao();
  const c = a.cliente ? await clienteAtual(request) : null;
  let pode = c !== null && c.id === a.cliente;
  if (!pode) {
    const q = await quemE(request);
    pode = Boolean(q && !q.falta2e && (a.briefing ? q.acessos.includes("pedidos") : q.acessos.includes("chamados") || a.responsavel === numeroDe(q)));
  }
  if (!pode) return nao();
  const mini = a.imagem && new URL(request.url).searchParams.has("mini");
  const b = await bytesDoArquivo(id, mini);
  return new Response(new Uint8Array(b), {
    headers: {
      "Content-Type": mini ? "image/webp" : a.tipo,
      "Content-Length": String(b.length),
      "Content-Disposition": `${a.imagem ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(a.nome)}`,
      // Mesmo que alguém envie uma página disfarçada, ela não roda neste endereço.
      "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src 'self'",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=86400",
      "X-Robots-Tag": "noindex",
    },
  });
}
