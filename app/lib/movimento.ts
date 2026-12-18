// Motor de movimento: um único laço de animação liga a rolagem à variável CSS --p (0 a 1, suavizada) de cada cena.
// Com "reduzir movimento" ligado no sistema nada disto roda, e o CSS mostra as cenas paradas.
import { useEffect, useRef, type RefObject } from "react";

export const menosMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Cena {
  el: HTMLElement;
  modo: "preso" | "passa" | "chega";
  p: number;
}
const cenas = new Set<Cena>();
let quadro = 0;
let antes = 0;

function alvo({ el, modo }: Cena) {
  const r = el.getBoundingClientRect();
  if (modo === "chega") return Math.min(1, Math.max(0, (innerHeight - r.top) / r.height));
  const v = modo === "preso" ? -r.top / Math.max(1, r.height - innerHeight) : (innerHeight - r.top) / (innerHeight + r.height);
  return Math.min(1, Math.max(0, v));
}

function laco(agora: number) {
  const dt = Math.min(0.05, (agora - antes) / 1000);
  antes = agora;
  const k = 1 - Math.exp(-dt * 10);
  for (const c of cenas) {
    const a = alvo(c);
    const p = Math.abs(a - c.p) < 0.0004 ? a : c.p + (a - c.p) * k;
    if (p !== c.p) {
      c.p = p;
      c.el.style.setProperty("--p", p.toFixed(4));
    }
  }
  quadro = cenas.size ? requestAnimationFrame(laco) : 0;
}

/**
 * Liga a cena à rolagem. "preso": 0 quando o topo encosta no alto da tela, 1 quando o fim encosta embaixo (cenas sticky).
 * "passa": 0 ao entrar por baixo, 1 ao sair por cima. "chega": 1 quando o elemento termina de aparecer.
 * O objeto devolvido guarda o progresso para quem desenha em canvas.
 */
export function useCena<T extends HTMLElement>(modo: Cena["modo"]): { ref: RefObject<T | null>; progresso: () => number } {
  const ref = useRef<T>(null);
  const cena = useRef<Cena | null>(null);
  useEffect(() => {
    if (!ref.current || menosMovimento()) return;
    const c: Cena = { el: ref.current, modo, p: 0 };
    c.p = alvo(c);
    c.el.style.setProperty("--p", c.p.toFixed(4));
    cena.current = c;
    cenas.add(c);
    if (!quadro) {
      antes = performance.now();
      quadro = requestAnimationFrame(laco);
    }
    return () => void cenas.delete(c);
  }, [modo]);
  return { ref, progresso: () => cena.current?.p ?? 0 };
}

/** Botões que acompanham o mouse de leve (todos os .btn, com um ouvinte só). */
export function ligarIma() {
  if (menosMovimento() || !matchMedia("(hover: hover)").matches) return;
  let atual: HTMLElement | null = null;
  const solta = () => {
    atual?.style.removeProperty("--mx");
    atual?.style.removeProperty("--my");
    atual = null;
  };
  const move = (e: PointerEvent) => {
    const b = (e.target as Element).closest?.<HTMLElement>(".btn") ?? null;
    if (b !== atual) solta();
    if (!b) return;
    atual = b;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--mx", `${((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1)}px`);
    b.style.setProperty("--my", `${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`);
  };
  document.addEventListener("pointermove", move, { passive: true });
  return () => {
    document.removeEventListener("pointermove", move);
    solta();
  };
}

/** Rolagem suave no computador. No toque e em formulários longos fica a rolagem do próprio aparelho. */
export function ligarRolagemSuave() {
  if (menosMovimento() || !matchMedia("(pointer: fine)").matches) return;
  let parar = () => {};
  let saiu = false;
  void import("lenis").then(({ default: Lenis }) => {
    if (saiu) return;
    const l = new Lenis({ lerp: 0.11, autoRaf: true });
    parar = () => l.destroy();
  });
  return () => {
    saiu = true;
    parar();
  };
}
