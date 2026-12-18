// Primeira tela: a logo em 3D entre as duas frases. Ao rolar, as metades se abrem, a câmera passa pelo meio
// e a cena se rasga no ângulo da logo, revelando o "monte seu site" que está parado por baixo (.abre-dupla no CSS).
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { menosMovimento, useCena } from "~/lib/movimento";
import { Link } from "./Elo";
import { Marca } from "./ui";

export function Abertura() {
  const { ref, progresso } = useCena<HTMLElement>("preso");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pronto, setPronto] = useState(false);
  const pega = useRef(progresso);
  pega.current = progresso;

  useEffect(() => {
    let desmonta = () => {};
    let saiu = false;
    // Economia de dados ligada: fica a logo em vetor, sem baixar o 3D.
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    void import("~/lib/logo3d")
      .then(({ montarLogo3d }) => {
        if (saiu || !canvas.current) return;
        desmonta = montarLogo3d({ canvas: canvas.current, progresso: () => pega.current(), parado: menosMovimento(), pronto: () => setPronto(true) });
      })
      .catch(() => {
        // sem WebGL: a logo em vetor continua no lugar
      });
    return () => {
      saiu = true;
      desmonta();
    };
  }, []);

  return (
    <section ref={ref} className="abre">
      <div className="abre-palco escuro">
        <div className="abre-cena" aria-hidden="true">
          <canvas ref={canvas} className={pronto ? "" : "opacity-0"} />
          {!pronto && <Marca className="abre-vetor" />}
        </div>
        <div className="abre-grade">
          <h1 className="abre-frase">
            <Frase className="abre-l1">Diga o que você precisa.</Frase>{" "}
            <Frase className="abre-l2" atraso={4}>
              A gente desenvolve.
            </Frase>
          </h1>
          <div className="abre-pe">
            <p>Sites, lojas virtuais e sistemas web, do pedido ao ar.</p>
            <Link to="/briefing" className="btn">
              Começar meu projeto
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Frase({ children, className, atraso = 0 }: { children: string; className: string; atraso?: number }) {
  return (
    <span className={`titulo titulo-ja ${className}`}>
      {children.split(" ").map((p, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span className="pal">
            <span style={{ "--i": i + atraso } as CSSProperties}>{p}</span>
          </span>
        </span>
      ))}
    </span>
  );
}
