// O vídeo de um post enquanto é feito (?estado) e depois de pronto. O arquivo fica 1 hora no servidor.
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import type { Route } from "./+types/redes-video";
import { exigir } from "~/lib/auth.server";
import { verVideo } from "~/redes/video.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  await exigir(request, "redes");
  const v = verVideo(params.token);
  if (new URL(request.url).searchParams.has("estado")) return Response.json({ estado: v?.estado ?? "sumiu", andou: v?.andou ?? 0 }, { headers: { "Cache-Control": "no-store" } });
  if (!v?.arquivo || !v.tamanho) return new Response("Vídeo não encontrado. Gere de novo.", { status: 404 });

  // O iPhone só toca vídeo de quem responde por partes.
  const total = v.tamanho;
  const pedido = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") ?? "");
  let de = 0;
  let ate = total - 1;
  const parte = Boolean(pedido && (pedido[1] || pedido[2]));
  if (pedido && parte) {
    if (pedido[1]) {
      de = Number(pedido[1]);
      if (pedido[2]) ate = Math.min(ate, Number(pedido[2]));
    } else de = Math.max(0, total - Number(pedido[2]));
    if (de > ate) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  }
  return new Response(Readable.toWeb(createReadStream(v.arquivo, { start: de, end: ate })) as ReadableStream, {
    status: parte ? 206 : 200,
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(ate - de + 1),
      "Accept-Ranges": "bytes",
      ...(parte ? { "Content-Range": `bytes ${de}-${ate}/${total}` } : {}),
      "Cache-Control": "private, no-store",
    },
  });
}
