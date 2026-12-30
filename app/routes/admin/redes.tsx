// Posts do Instagram da agência: escolher o tipo, ajustar os textos (a IA sugere), ver a arte e baixar. Publicar é à mão.
// Plano: docs/plano-instagram.md.
import { useEffect, useRef, useState } from "react";
import { data, Form, Link, useFetcher, useNavigation } from "react-router";
import type { Route } from "./+types/redes";
import { Aviso } from "~/components/Painel";
import { exigir, numeroDe } from "~/lib/auth.server";
import { dataHora } from "~/lib/datas";
import { anotar } from "~/lib/equipe.server";
import { temChave } from "~/lib/assistente.server";
import { gerarImagens } from "~/redes/arte.server";
import { pedeAntes } from "~/components/Pergunta";
import { MUSICA_IDS, MUSICAS, type Musica } from "~/redes/musica";
import { apagarPost, depoimentosParaPost, lerImagem, lerPost, listarPosts, marcarPublicado, prepararFoto, salvarPost, sugerirTextos } from "~/redes/posts.server";
import { falta, FORMATOS, FORMATOS_DO, IMAGENS, LIMITE, limiteTexto, limparCampos, nomeArquivo, padrao, referencias, TIPO_IDS, TIPOS, type Campos, type DepoimentoPost } from "~/redes/tipos";
import { comecarVideo, fazendoVideo } from "~/redes/video.server";

export const meta = () => [{ title: "Redes | Mídia Kest" }];

export async function loader({ request }: Route.LoaderArgs) {
  await exigir(request, "redes");
  const [depoimentos, posts] = await Promise.all([depoimentosParaPost(), listarPosts()]);
  const id = Number(new URL(request.url).searchParams.get("post")) || 0;
  const aberto = id ? await lerPost(id, depoimentos) : null;
  return { depoimentos, posts, aberto: aberto ? { id, campos: aberto } : null, ia: temChave() };
}

const FOTO_MAX = 10 * 1024 * 1024;
type Resposta = { erro: string; id?: number; imagens?: string[]; video?: string; campos?: Campos };

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigir(request, "redes");
  const f = await request.formData();
  const acao = String(f.get("acao"));
  const id = Number(f.get("id")) || 0;
  if (acao === "publicado") {
    await marcarPublicado(id, f.get("sim") === "1");
    return data<Resposta>({ erro: "" });
  }
  if (acao === "apagar") {
    await apagarPost(id);
    await anotar(eu, "Apagou um post do histórico de Redes", "/admin/redes");
    return data<Resposta>({ erro: "" });
  }
  const depoimentos = await depoimentosParaPost();
  let c: Campos | null = null;
  try {
    c = limparCampos(JSON.parse(String(f.get("campos") ?? "")), depoimentos);
  } catch {
    // tratado abaixo
  }
  if (!c) return data<Resposta>({ erro: "Os campos vieram incompletos. Recarregue a página." }, { status: 400 });

  if (acao === "sugerir") {
    if (!temChave()) return data<Resposta>({ erro: "A IA não está configurada no servidor." }, { status: 400 });
    const s = await sugerirTextos(c, String(f.get("ideia") ?? "").trim(), depoimentos);
    return s ? data<Resposta>({ erro: "", campos: s }) : data<Resposta>({ erro: "A IA não respondeu agora (cota do dia ou demora). Tente de novo em alguns minutos ou escreva você." }, { status: 503 });
  }

  const motivo = falta(c);
  if (motivo) return data<Resposta>({ erro: motivo }, { status: 400 });
  try {
    const negocio = c.tipo === "depoimento" ? (depoimentos.find((d) => String(d.id) === c.ref)?.negocio ?? "") : "";
    let foto: Buffer | null = null;
    if (c.imagem === "envio") {
      const arquivo = f.get("foto");
      if (arquivo instanceof File && arquivo.size) {
        if (arquivo.size > FOTO_MAX) return data<Resposta>({ erro: "A imagem passou de 10 MB. Envie uma menor." }, { status: 400 });
        foto = await prepararFoto(new Uint8Array(await arquivo.arrayBuffer()));
        if (!foto) return data<Resposta>({ erro: "Não consegui ler essa imagem. Use JPG, PNG ou WebP." }, { status: 400 });
      } else foto = await lerImagem(id);
      if (!foto) return data<Resposta>({ erro: "Escolha a imagem que vai no post." }, { status: 400 });
    }
    if (c.formato === "video") {
      const ocupado = () => data<Resposta>({ erro: "Já tem um vídeo sendo feito. Espere ele terminar e tente de novo." }, { status: 409 });
      if (fazendoVideo()) return ocupado();
      const salvo = await salvarPost(id, c, numeroDe(eu), foto);
      const video = comecarVideo(c, { negocio, foto });
      return video ? data<Resposta>({ erro: "", id: salvo, video }) : ocupado();
    }
    const imagens = await gerarImagens(c, { negocio, foto });
    const novo = await salvarPost(id, c, numeroDe(eu), foto);
    return data<Resposta>({ erro: "", id: novo, imagens: imagens.map((b) => `data:image/jpeg;base64,${b.toString("base64")}`) });
  } catch (e) {
    console.error("[redes] arte:", (e as Error).message);
    return data<Resposta>({ erro: "Não consegui gerar a arte. Tente de novo." }, { status: 500 });
  }
}

export default function Redes({ loaderData }: Route.ComponentProps) {
  const { aberto, depoimentos, posts, ia } = loaderData;
  return (
    <>
      <h1 className="t2">Redes</h1>
      <p className="lide mt-4 text-cinza">Posts do Instagram da agência. Escolha o tipo, ajuste os textos, gere a arte e baixe. A publicação é feita por você no aplicativo.</p>
      {aberto && (
        <p className="mt-4">
          Editando um post do histórico: gerar de novo grava por cima dele.{" "}
          <Link to="/admin/redes" className="ligacao">
            Começar um novo
          </Link>
        </p>
      )}
      <Editor key={aberto?.id ?? "novo"} inicial={aberto?.campos ?? padrao("trabalho", "", depoimentos)} idInicial={aberto?.id ?? 0} depoimentos={depoimentos} ia={ia} />
      <Historico posts={posts} />
    </>
  );
}

const ROTULOS: Record<Campos["tipo"], { titulo: string; texto: string; itens: string }> = {
  trabalho: { titulo: "Título", texto: "Texto", itens: "Destaques, um por slide" },
  chamada: { titulo: "Título", texto: "Texto", itens: "" },
  dica: { titulo: "Título da capa", texto: "Texto da capa (opcional)", itens: "Dicas, uma por slide" },
  meme: { titulo: "Situação (parte de cima)", texto: "Virada (parte de baixo)", itens: "" },
  depoimento: { titulo: "Nome", texto: "Depoimento", itens: "" },
};

function Editor({ inicial, idInicial, depoimentos, ia }: { inicial: Campos; idInicial: number; depoimentos: DepoimentoPost[]; ia: boolean }) {
  const [c, setC] = useState<Campos>(inicial);
  const [id, setId] = useState(idInicial);
  const [ideia, setIdeia] = useState("");
  const [copiou, setCopiou] = useState(false);
  const [foto, setFoto] = useState<File | null>(null);
  const arte = useFetcher<Resposta>();
  const sugestao = useFetcher<Resposta>();
  const gerado = useRef("");
  const links = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const s = sugestao.data?.campos;
    // Se a pessoa trocou o tipo, o projeto, o formato ou a imagem enquanto a IA escrevia, a escolha dela vale.
    if (sugestao.state === "idle" && s) setC((x) => (x.tipo === s.tipo && x.ref === s.ref ? { ...s, formato: x.formato, imagem: x.imagem } : x));
  }, [sugestao.state, sugestao.data]);
  useEffect(() => {
    if (arte.state === "idle" && arte.data?.id) setId(arte.data.id);
  }, [arte.state, arte.data]);

  const muda = (p: Partial<Campos>) => setC((x) => ({ ...x, ...p }));
  const refs = referencias(c.tipo, depoimentos);
  const r = ROTULOS[c.tipo];
  const comItens = c.tipo === "dica" || (c.tipo === "trabalho" && (c.formato === "carrossel" || c.formato === "video"));
  const atual = JSON.stringify(c);
  const imagens = arte.data?.imagens ?? [];
  const video = arte.data?.video;
  const eVideo = c.formato === "video";
  const desatualizada = (imagens.length > 0 || Boolean(video)) && gerado.current !== atual;

  const gerar = () => {
    gerado.current = atual;
    const f = new FormData();
    f.set("acao", "gerar");
    f.set("id", String(id));
    f.set("campos", atual);
    if (c.imagem === "envio" && foto) f.set("foto", foto);
    arte.submit(f, { method: "post", encType: "multipart/form-data" });
  };
  const baixarTodas = async () => {
    for (const a of links.current.slice(0, imagens.length)) {
      a?.click();
      await new Promise((ok) => setTimeout(ok, 400));
    }
  };
  const copiar = async () => {
    await navigator.clipboard.writeText(c.legenda);
    setCopiou(true);
    setTimeout(() => setCopiou(false), 2000);
  };

  return (
    <div className="mt-10 grid items-start gap-12 xl:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]">
      <div className="grid gap-7">
        <fieldset>
          <legend className="font-semibold">Tipo de post</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {TIPO_IDS.map((t) => (
              <label key={t} className="opcao" title={TIPOS[t].d}>
                <input type="radio" name="tipo" checked={c.tipo === t} onChange={() => {
                    setC(padrao(t, "", depoimentos));
                    setId(0);
                  }} />
                {TIPOS[t].l}
              </label>
            ))}
          </div>
          <p className="mt-2 text-[0.95rem] text-cinza">{TIPOS[c.tipo].d}.</p>
        </fieldset>

        {refs.length > 0 && (
          <label className="grid gap-2">
            <span className="font-semibold">{c.tipo === "trabalho" ? "Projeto" : c.tipo === "chamada" ? "Serviço ou forma de contratar" : "Depoimento"}</span>
            <select className="entrada" value={c.ref} onChange={(e) => {
                setC({ ...padrao(c.tipo, e.target.value, depoimentos), formato: c.formato });
                setId(0);
              }}>
              {refs.map((o) => (
                <option key={o.v} value={o.v}>
                  {o.l}
                </option>
              ))}
            </select>
          </label>
        )}
        {c.tipo === "depoimento" && refs.length === 0 && <p className="bg-menta p-4">Nenhum depoimento publicado ainda. Publique um em Clientes › Depoimentos.</p>}

        <fieldset>
          <legend className="font-semibold">Formato</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {FORMATOS_DO[c.tipo].map((fm) => (
              <label key={fm} className="opcao">
                <input type="radio" name="formato" checked={c.formato === fm} onChange={() => muda({ formato: fm })} />
                {FORMATOS[fm].l}
                <span className="ml-2 text-[0.85rem] opacity-70">{FORMATOS[fm].d}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-3">
          <label className="grid gap-2">
            <span className="font-semibold">Imagem</span>
            <select
              className="entrada"
              value={c.imagem}
              onChange={(e) => {
                gerado.current = "";
                muda({ imagem: e.target.value });
              }}
            >
              {IMAGENS.map((i) => (
                <option key={i.v} value={i.v}>
                  {i.l}
                </option>
              ))}
            </select>
          </label>
          {c.imagem === "envio" && (
            <label className="grid gap-2">
              <span className="text-[0.95rem] text-cinza">JPG, PNG ou WebP até 10 MB. Use só imagem sua ou com permissão: nada de foto ou meme tirado da internet.</span>
              <input
                type="file"
                className="max-w-full file:mr-4 file:border-2 file:border-solid file:border-preto file:bg-white file:px-4 file:py-2 file:font-semibold"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  gerado.current = "";
                  setFoto(e.target.files?.[0] ?? null);
                }}
              />
            </label>
          )}
        </div>

        {eVideo && (
          <label className="grid gap-2">
            <span className="font-semibold">Música</span>
            <select className="entrada" value={c.musica} onChange={(e) => muda({ musica: e.target.value as Musica })}>
              {MUSICA_IDS.map((m) => (
                <option key={m} value={m}>
                  {MUSICAS[m]}
                </option>
              ))}
            </select>
            <span className="text-[0.95rem] text-cinza">As trilhas são nossas, sem direito de terceiro. Para usar uma música em alta, deixe sem música e escolha no Instagram ao publicar.</span>
          </label>
        )}

        {ia && (
          <div className="grid gap-3 bg-menta p-5">
            <label className="grid gap-2">
              <span className="font-semibold">Sugestão da IA</span>
              <span className="text-[0.95rem] text-cinza">Opcional: diga a ideia ou o tom. A IA preenche os campos abaixo e você ajusta.</span>
              <input className="entrada" value={ideia} maxLength={LIMITE.ideia} onChange={(e) => setIdeia(e.target.value)} placeholder="Ex.: foco em quem vende pelo WhatsApp" />
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className="btn btn-preto btn-p" disabled={sugestao.state !== "idle"} onClick={() => sugestao.submit({ acao: "sugerir", campos: atual, ideia }, { method: "post" })}>
                {sugestao.state !== "idle" ? "Escrevendo..." : "Sugerir textos"}
              </button>
              <Aviso erro={sugestao.state === "idle" ? sugestao.data?.erro : ""} />
            </div>
          </div>
        )}

        {c.tipo !== "meme" && <Campo rotulo="Selo (texto pequeno em cima)" valor={c.selo} max={LIMITE.selo} onChange={(selo) => muda({ selo })} />}
        <Campo rotulo={r.titulo} valor={c.titulo} max={LIMITE.titulo} onChange={(titulo) => muda({ titulo })} />
        <Campo rotulo={r.texto} valor={c.texto} max={limiteTexto(c.tipo)} longo onChange={(texto) => muda({ texto })} />

        {comItens && (
          <fieldset className="grid gap-3">
            <legend className="font-semibold">{r.itens}</legend>
            {c.itens.map((it, i) => (
              <div key={i} className="flex gap-2">
                <input
                  className="entrada"
                  aria-label={`Item ${i + 1}`}
                  value={it}
                  maxLength={LIMITE.item}
                  onChange={(e) => muda({ itens: c.itens.map((x, j) => (j === i ? e.target.value : x)) })}
                />
                <button type="button" className="shrink-0 px-3 font-semibold underline underline-offset-4" onClick={() => muda({ itens: c.itens.filter((_, j) => j !== i) })}>
                  Tirar
                </button>
              </div>
            ))}
            {c.itens.length < LIMITE.itens && (
              <button type="button" className="justify-self-start py-1 font-semibold underline underline-offset-4" onClick={() => muda({ itens: [...c.itens, ""] })}>
                + Acrescentar
              </button>
            )}
            {c.tipo === "trabalho" && c.formato === "carrossel" && c.itens.length === 0 && <p className="text-[0.95rem] text-cinza">Sem destaques, o carrossel mostra duas partes do site sem texto.</p>}
          </fieldset>
        )}

        <label className="grid gap-2">
          <span className="font-semibold">Legenda</span>
          <textarea className="entrada" value={c.legenda} maxLength={LIMITE.legenda} onChange={(e) => muda({ legenda: e.target.value })} rows={6} />
        </label>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pl-1">
          <button type="button" className="btn" disabled={arte.state !== "idle"} onClick={gerar}>
            {arte.state !== "idle" ? "Gerando..." : imagens.length || video ? "Gerar de novo" : eVideo ? "Gerar o vídeo" : "Gerar a arte"}
          </button>
          <Aviso erro={arte.state === "idle" ? arte.data?.erro : ""} />
        </div>
      </div>

      <section className="min-w-0 xl:sticky xl:top-6" aria-live="polite">
        <h2 className="t3">Prévia</h2>
        {video ? (
          <>
            {desatualizada && <p className="mt-3 font-semibold text-erro">Você mudou o post depois de gerar. Gere de novo antes de baixar.</p>}
            <PreviaVideo key={video} token={video} nome={nomeArquivo(c, 1, "mp4")} copiou={copiou} copiar={copiar} />
          </>
        ) : imagens.length === 0 ? (
          <p className="mt-3 bg-menta p-5">{arte.state !== "idle" ? "Gerando a arte..." : eVideo ? "Ajuste os textos e clique em Gerar o vídeo. Ele fica pronto em um ou dois minutos." : "Ajuste os textos e clique em Gerar a arte. A prévia é a mesma imagem que você vai baixar."}</p>
        ) : (
          <>
            {desatualizada && <p className="mt-3 font-semibold text-erro">Você mudou os textos depois de gerar. Clique em Gerar de novo antes de baixar.</p>}
            <div className="mt-4 flex snap-x gap-4 overflow-x-auto pb-3">
              {imagens.map((src, i) => (
                <figure key={i} className="w-[min(22rem,80vw)] shrink-0 snap-start">
                  <img src={src} alt={`Slide ${i + 1} de ${imagens.length}`} className="w-full border border-linha" />
                  <figcaption className="mt-2 flex justify-between gap-3">
                    <span className="text-cinza">
                      {i + 1} de {imagens.length}
                    </span>
                    <a ref={(el) => void (links.current[i] = el)} href={src} download={nomeArquivo(c, i + 1)} className="ligacao">
                      Baixar
                    </a>
                  </figcaption>
                </figure>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
              {imagens.length > 1 && (
                <button type="button" className="btn btn-preto btn-p" onClick={baixarTodas}>
                  Baixar os {imagens.length}
                </button>
              )}
              <button type="button" className="btn btn-linha btn-p" onClick={copiar}>
                {copiou ? "Legenda copiada" : "Copiar a legenda"}
              </button>
            </div>
            <p className="mt-4 text-[0.95rem] text-cinza">Ficou salvo no histórico abaixo. Depois de postar no Instagram, marque como publicado.</p>
          </>
        )}
      </section>
    </div>
  );
}

/** Acompanha o vídeo até ficar pronto e mostra para assistir e baixar. */
function PreviaVideo({ token, nome, copiou, copiar }: { token: string; nome: string; copiou: boolean; copiar: () => void }) {
  const [v, setV] = useState({ estado: "fazendo", andou: 0 });
  const url = `/admin/redes/video/${token}`;
  useEffect(() => {
    let vivo = true;
    let espera: ReturnType<typeof setTimeout>;
    const olha = async () => {
      let segue = true;
      try {
        const r = await fetch(`${url}?estado`);
        if (r.ok) {
          const novo = await r.json();
          if (!vivo) return;
          setV(novo);
          segue = novo.estado === "fazendo";
        }
      } catch {
        // Rede caiu por um instante: tenta de novo.
      }
      if (vivo && segue) espera = setTimeout(olha, 1500);
    };
    void olha();
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, [url]);

  if (v.estado === "fazendo") {
    const pct = Math.round(v.andou * 100);
    return (
      <div className="mt-3 bg-menta p-5">
        <p className="font-semibold">Montando o vídeo: {pct}%</p>
        <progress className="mt-3 w-full accent-verde-escuro" max={100} value={pct} aria-label="Andamento do vídeo" />
        <p className="mt-2 text-[0.95rem] text-cinza">Leva um ou dois minutos. Deixe esta página aberta.</p>
      </div>
    );
  }
  if (v.estado !== "pronto") return <p className="mt-3 bg-menta p-5">{v.estado === "erro" ? "Não consegui montar o vídeo. Tente gerar de novo." : "Este vídeo não está mais no servidor. Gere de novo."}</p>;
  return (
    <>
      <video src={url} controls playsInline loop className="mt-4 w-[min(22rem,80vw)] border border-linha" />
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <a href={url} download={nome} className="btn btn-preto btn-p">
          Baixar o vídeo
        </a>
        <button type="button" className="btn btn-linha btn-p" onClick={copiar}>
          {copiou ? "Legenda copiada" : "Copiar a legenda"}
        </button>
      </div>
      <p className="mt-4 text-[0.95rem] text-cinza">Baixe agora: o arquivo fica 1 hora no servidor. Os textos ficam salvos no histórico, e dá para gerar de novo.</p>
    </>
  );
}

function Campo({ rotulo, valor, max, longo, onChange }: { rotulo: string; valor: string; max: number; longo?: boolean; onChange: (v: string) => void }) {
  return (
    <label className="grid gap-2">
      <span className="flex justify-between gap-3">
        <span className="font-semibold">{rotulo}</span>
        <span className="text-[0.9rem] text-cinza">
          {valor.length}/{max}
        </span>
      </span>
      {longo ? (
        <textarea className="entrada" value={valor} maxLength={max} onChange={(e) => onChange(e.target.value)} rows={3} />
      ) : (
        <input className="entrada" value={valor} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

function Historico({ posts }: { posts: Awaited<ReturnType<typeof listarPosts>> }) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <section className="mt-20 max-w-[60rem]">
      <h2 className="t3">Histórico</h2>
      {posts.length === 0 ? (
        <p className="mt-3 text-cinza">Os posts que você gerar aparecem aqui.</p>
      ) : (
        <ul className="mt-5 border-t-2 border-preto">
          {posts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-linha py-4">
              <div className="min-w-0">
                <p className="font-semibold break-words">{p.titulo || "Sem título"}</p>
                <p className="text-[0.95rem] text-cinza">
                  {TIPOS[p.tipo]?.l ?? p.tipo} · {FORMATOS[p.formato]?.l ?? p.formato} · {p.publicadoEm ? `publicado em ${dataHora(p.publicadoEm)}` : `feito em ${dataHora(p.atualizadoEm)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-5">
                <Link to={`/admin/redes?post=${p.id}`} className="py-2 font-semibold underline underline-offset-4">
                  Abrir
                </Link>
                <Form method="post" preventScrollReset>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="sim" value={p.publicadoEm ? "0" : "1"} />
                  <button name="acao" value="publicado" className="py-2 font-semibold underline underline-offset-4" disabled={ocupado}>
                    {p.publicadoEm ? "Desmarcar publicado" : "Marcar como publicado"}
                  </button>
                </Form>
                <Form method="post" preventScrollReset>
                  <input type="hidden" name="id" value={p.id} />
                  <button name="acao" value="apagar" className="py-2 font-semibold text-erro underline underline-offset-4" disabled={ocupado} onClick={pedeAntes({ titulo: "Apagar este post?", texto: "Ele sai do histórico do painel. O que já está no Instagram continua lá.", sim: "Apagar o post" })}>
                    Apagar
                  </button>
                </Form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
