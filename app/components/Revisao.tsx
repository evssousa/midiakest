// O protótipo aberto com os comentários presos nele. O cliente comenta; a agência lê e marca como feito.
// A conversa com a página do protótipo é por mensagens (public/revisar.js). Regras em docs/prototipo.md.
import { useEffect, useRef, useState } from "react";
import { Link, useFetcher, useNavigation } from "react-router";
import type { Marcacao } from "~/lib/marcacoes";
import { FormPergunta } from "./AreaCliente";
import { Aviso } from "./Painel";

interface Ponto {
  caminho: string;
  seletor: string;
  trecho: string;
  rx: number;
  ry: number;
  largura: number;
}
interface Props {
  url: string;
  voltar: string;
  empresa: string;
  marcacoes: Marcacao[];
  /** O cliente pode comentar agora. */
  comenta?: boolean;
  agencia?: boolean;
  /** Outro jeito de responder, quando o protótipo não aceita comentários. */
  erro?: string | null;
}
const MENOR = "py-1 font-semibold underline underline-offset-4";

export function Revisao({ url, voltar, empresa, marcacoes, comenta = false, agencia = false, erro }: Props) {
  const quadro = useRef<HTMLIFrameElement>(null);
  const lado = useRef<HTMLElement>(null);
  const [src, setSrc] = useState("");
  const [pronto, setPronto] = useState<boolean | null>(null);
  const [comentando, setComentando] = useState(comenta);
  const [celular, setCelular] = useState(false);
  const [ponto, setPonto] = useState<Ponto | null>(null);
  const [aberta, setAberta] = useState(0);
  const f = useFetcher<{ erro?: string | null }>();
  const ocupado = useNavigation().state !== "idle";
  const origem = new URL(url).origin;
  const novas = marcacoes.filter((m) => !m.enviada);

  const manda = (d: object) => quadro.current?.contentWindow?.postMessage({ mk: 1, ...d }, origem);
  const estado = useRef(() => {});
  estado.current = () => manda({ tipo: "estado", comentando: comentando && comenta, pontos: marcacoes.map(({ n, caminho, seletor, rx, ry, feita }) => ({ n, caminho, seletor, rx, ry, feita })) });

  useEffect(() => {
    const ouvir = (e: MessageEvent) => {
      if (e.origin !== origem || e.source !== quadro.current?.contentWindow || e.data?.mk !== 1) return;
      const d = e.data;
      if (d.tipo === "pronto") {
        setPronto(true);
        estado.current();
      }
      if (d.tipo === "ponto") {
        setPonto({ caminho: String(d.caminho), seletor: String(d.seletor), trecho: String(d.trecho ?? ""), rx: Number(d.rx), ry: Number(d.ry), largura: Number(d.largura) });
        setAberta(0);
        lado.current?.scrollTo(0, 0);
      }
      if (d.tipo === "abrir") setAberta(Number(d.n));
    };
    addEventListener("message", ouvir);
    // Só abre depois de escutar: o "pronto" do protótipo não se perde.
    setSrc(url);
    const t = setTimeout(() => setPronto((p) => p ?? false), 12_000);
    return () => {
      removeEventListener("message", ouvir);
      clearTimeout(t);
    };
  }, [origem, url]);
  useEffect(() => estado.current(), [marcacoes, comentando, pronto]);
  useEffect(() => {
    if (f.state === "idle" && f.data && !f.data.erro) setPonto(null);
  }, [f.state, f.data]);
  useEffect(() => {
    if (aberta) document.getElementById(`c${aberta}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [aberta]);

  return (
    <div className="grid h-svh grid-rows-[minmax(0,1fr)_minmax(0,45svh)] lg:grid-cols-[minmax(0,1fr)_25rem] lg:grid-rows-1">
      <div className="grid min-h-0 justify-items-center bg-[#dfe5e1]">
        {src && <iframe ref={quadro} src={src} title={`Prévia do site de ${empresa}`} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" className={`h-full border-0 bg-white ${celular ? "w-[390px] max-w-full" : "w-full"}`} />}
      </div>
      <aside ref={lado} className="flex min-h-0 flex-col gap-6 overflow-y-auto border-t-4 border-preto p-5 lg:border-t-0 lg:border-l-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <Link to={voltar} className="ligacao py-1">
            Voltar para o pedido
          </Link>
          <button type="button" className={`${MENOR} max-lg:hidden`} aria-pressed={celular} onClick={() => setCelular(!celular)}>
            {celular ? "Ver no computador" : "Ver no celular"}
          </button>
        </div>
        {ponto && comenta && (
          <f.Form method="post" className="grid gap-3 bg-verde p-5">
            <input type="hidden" name="acao" value="marcar" />
            {Object.entries(ponto).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <label>
              <span className="mb-2 block font-semibold">O que mudar neste ponto?</span>
              {ponto.trecho && <span className="mb-2 block text-[0.95rem] break-words">"{ponto.trecho}"</span>}
              <textarea key={ponto.seletor + ponto.rx} name="texto" required autoFocus maxLength={2000} rows={3} className="entrada !min-h-24" />
            </label>
            <Aviso erro={f.state === "idle" ? f.data?.erro : null} />
            <div className="flex flex-wrap items-center gap-5">
              <button className="btn btn-preto btn-p ml-1" disabled={f.state !== "idle"}>
                Salvar comentário
              </button>
              <button type="button" className={MENOR} onClick={() => setPonto(null)}>
                Cancelar
              </button>
            </div>
          </f.Form>
        )}
        <h1 className="t3">{agencia ? `Comentários de ${empresa}` : "Comente em cima do site"}</h1>

        {pronto === false && (
          <p className="border-l-8 border-erro bg-menta p-4">
            {agencia
              ? "Este protótipo não carregou o arquivo de comentários. Confira a linha do revisar.js e a permissão para abrir dentro deste site. O passo a passo está em modelos/README.md."
              : "Esta prévia não aceita comentários em cima dela. Volte para o pedido e escreva os ajustes por lá."}
          </p>
        )}
        {comenta && pronto && (
          <div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="O que o toque faz">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" aria-pressed={comentando === v} className={`border-2 border-preto px-4 py-2 font-semibold ${comentando === v ? "bg-preto text-white" : "hover:bg-menta"}`} onClick={() => setComentando(v)}>
                  {v ? "Comentar" : "Navegar"}
                </button>
              ))}
            </div>
            <p className="mt-3 text-cinza">{comentando ? "Toque no ponto do site que você quer mudar e escreva." : "Use o site normalmente e mude de página. Volte para Comentar quando achar o ponto."}</p>
          </div>
        )}
        {pronto === null && <p className="text-cinza">Abrindo a prévia...</p>}

        {marcacoes.length > 0 && (
          <ol className="grid gap-3">
            {marcacoes.map((m) => (
              <li key={m.id} id={`c${m.n}`} className={`border-2 p-4 ${aberta === m.n ? "border-preto bg-menta" : "border-linha"}`}>
                <p className="flex items-start gap-3">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[0.95rem] font-semibold text-white ${m.feita ? "bg-cinza" : "bg-preto"}`}>{m.n}</span>
                  <span className={`min-w-0 break-words whitespace-pre-line ${m.feita ? "text-cinza line-through" : ""}`}>{m.texto}</span>
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 pl-10 text-[0.95rem]">
                  {pronto && (
                    <button type="button" className={MENOR} onClick={() => (setAberta(m.n), manda({ tipo: "ir", caminho: m.caminho, seletor: m.seletor }))}>
                      Ver no site
                    </button>
                  )}
                  {m.feita && !agencia && <span className="text-cinza">Feito</span>}
                  {agencia && <span className="break-all text-cinza">{m.caminho}, tela de {m.largura}px</span>}
                  {((comenta && !m.enviada) || (agencia && m.enviada)) && (
                    <f.Form method="post">
                      <input type="hidden" name="id" value={m.id} />
                      <button name="acao" value={agencia ? (m.feita ? "refazer" : "feita") : "apagar"} className={MENOR}>
                        {agencia ? (m.feita ? "Desmarcar" : "Marcar como feito") : "Apagar"}
                      </button>
                    </f.Form>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        {agencia && marcacoes.length === 0 && <p className="text-cinza">O cliente ainda não comentou neste protótipo.</p>}

        {comenta && novas.length > 0 && (
          <FormPergunta id="enviar-ajustes" method="post" className="grid gap-4 border-t-2 border-preto pt-5" pergunta={{ titulo: "Enviar para a agência?", texto: "Fazemos as mudanças e avisamos quando a nova versão estiver pronta.", sim: `Sim, enviar ${novas.length === 1 ? "1 ajuste" : `${novas.length} ajustes`}` }}>
            <label>
              <span className="mb-2 block font-semibold">Mais alguma coisa? (opcional)</span>
              <textarea name="texto" maxLength={1500} rows={2} className="entrada !min-h-20" />
            </label>
          </FormPergunta>
        )}
        <Aviso erro={erro} />
        {/* Sempre à vista: sem enviar, a agência não recebe os comentários. */}
        {comenta && novas.length > 0 && !ponto && (
          <div className="sticky -bottom-5 -mx-5 mt-auto -mb-5 border-t-2 border-preto bg-white px-5 py-3">
            <button form="enviar-ajustes" name="acao" value="enviar" className="btn btn-preto ml-1" disabled={ocupado}>
              Enviar {novas.length === 1 ? "1 ajuste" : `${novas.length} ajustes`} para a agência
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
