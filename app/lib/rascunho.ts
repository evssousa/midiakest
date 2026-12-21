// Respostas guardadas no navegador. A prévia do orçamento e o briefing usam o mesmo rascunho: o que foi marcado em um aparece no outro.
import { limpar, type Respostas } from "./briefing";

const CHAVE = "mk_briefing";

/** O que veio no endereço (tipo, plano, empresa) tem preferência sobre o rascunho. */
export function comRascunho(atual: Respostas): Respostas {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
    if (s) return limpar({ ...s, ...Object.fromEntries(Object.entries(atual).filter(([, v]) => v.length)) });
  } catch {
    // rascunho ilegível: começa do zero
  }
  return atual;
}
export function guardarRascunho(r: Respostas) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(r));
  } catch {
    // sem armazenamento: segue sem rascunho
  }
}
export function apagarRascunho() {
  try {
    localStorage.removeItem(CHAVE);
  } catch {}
}
