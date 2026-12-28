// Um modelo da Base Kest à vista do cliente: vídeo da rolagem, foto no celular, exemplo navegável e atalho para o briefing.
import { useEffect, useRef, useState } from "react";
import type { Modelo } from "~/lib/modelos";
import { Link } from "./Elo";

/** Toca sozinho quando aparece. Com "reduzir movimento", só a capa, até a pessoa apertar. */
function Rolagem({ m }: { m: Modelo }) {
  const video = useRef<HTMLVideoElement>(null);
  /** A pessoa parou o vídeo: rolar a página não liga de novo. */
  const parou = useRef(false);
  const [toca, setToca] = useState(false);
  useEffect(() => {
    const v = video.current!;
    parou.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const olho = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) v.pause();
      else if (!parou.current) v.play().catch(() => {});
    }, { threshold: 0.35 });
    olho.observe(v);
    return () => olho.disconnect();
  }, []);
  return (
    <>
      <video ref={video} src={`/modelos/${m.id}/video.mp4`} poster={`/modelos/${m.id}/capa.webp`} width={960} height={600} muted loop playsInline preload="none" aria-label={`O modelo ${m.nome} sendo rolado, do começo ao fim`} onPlay={() => setToca(true)} onPause={() => setToca(false)} />
      <button
        type="button"
        className="modelo-pausa"
        aria-label={`${toca ? "Pausar" : "Tocar"} o vídeo do modelo ${m.nome}`}
        onClick={() => {
          const v = video.current!;
          parou.current = !v.paused;
          if (v.paused) v.play().catch(() => {});
          else v.pause();
        }}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">{toca ? <path d="M4 3h4v14H4zM12 3h4v14h-4z" /> : <path d="M5 2l13 8-13 8z" />}</svg>
      </button>
    </>
  );
}

export function CardModelo({ m }: { m: Modelo }) {
  return (
    <article className="modelo" id={m.id}>
      <div className="modelo-telas">
        <div className="modelo-tela">
          <span className="projeto-barra" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <Rolagem m={m} />
        </div>
        <img className="modelo-celular" src={`/modelos/${m.id}/celular.webp`} width={390} height={800} loading="lazy" decoding="async" alt={`O modelo ${m.nome} no celular`} />
      </div>
      <div>
        <h3 className="t2">{m.nome}</h3>
        <p className="mt-5">{m.texto}</p>
        <dl className="mt-5 grid gap-3">
          <div>
            <dt className="font-semibold">Combina com</dt>
            <dd>{m.para}</dd>
          </div>
          <div>
            <dt className="font-semibold">No exemplo</dt>
            <dd>{m.exemplo}, com nome e dados inventados</dd>
          </div>
          <div>
            <dt className="font-semibold">{m.paginas ? "Páginas" : m.telas ? "Telas" : "Tamanho"}</dt>
            <dd>
              {m.paginas || m.telas ? (
                <ul className="flex flex-wrap gap-x-4">
                  {(m.paginas ?? m.telas)!.map(([nome, endereco]) => (
                    <li key={nome}>
                      <a href={`/modelos/${m.id}/${endereco}`} className="ligacao inline-block py-1">
                        {nome}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                "Uma página só, do começo ao pedido"
              )}
            </dd>
          </div>
        </dl>
        <div className="mt-8 flex flex-wrap gap-x-5 gap-y-4 pl-1">
          <a href={`/modelos/${m.id}/`} className="btn btn-preto" aria-label={`Abrir o exemplo do modelo ${m.nome}`}>
            Abrir o exemplo
          </a>
          <Link to={`/briefing?tipo=${m.tipo}&visual=modelo&modelo=${m.id}`} className="btn btn-linha" aria-label={`Quero um assim, a partir do modelo ${m.nome}`}>
            Quero um assim
          </Link>
        </div>
      </div>
    </article>
  );
}
