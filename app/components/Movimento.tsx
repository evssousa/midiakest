// Peças de animação reutilizáveis: título que sobe por palavra e moldura que inclina com o mouse.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { menosMovimento } from "~/lib/movimento";

/** Título revelado palavra por palavra ao aparecer. `ja`: anima na abertura da página, sem esperar o JavaScript. */
export function Titulo({ as: Tag = "h2", className = "", children, ja = false }: { as?: "h1" | "h2"; className?: string; children: string; ja?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    if (ja || !ref.current) return;
    const io = new IntersectionObserver(
      ([x]) => {
        if (!x.isIntersecting) return;
        setVisto(true);
        io.disconnect();
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ja]);
  return (
    <Tag ref={ref} className={`titulo ${ja ? "titulo-ja" : visto ? "visto" : "espera"} ${className}`}>
      {children.split(" ").map((p, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span className="pal">
            <span style={{ "--i": i } as CSSProperties}>{p}</span>
          </span>
        </span>
      ))}
    </Tag>
  );
}

/** Inclina o conteúdo em 3D conforme a posição do mouse na tela. */
export function Inclina({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (menosMovimento() || !matchMedia("(hover: hover)").matches) return;
    const move = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / innerWidth));
      const y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / innerHeight));
      el.style.setProperty("--ry", `${(x * 14).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${(-y * 12).toFixed(2)}deg`);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);
  return (
    <div ref={ref} className={`inclina ${className}`}>
      <div>{children}</div>
    </div>
  );
}
