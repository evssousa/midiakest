// De qual anúncio ou site a pessoa veio. Fica só nesta visita (sessionStorage) e vai junto com o briefing,
// para saber qual post patrocinado trouxe o pedido.
const CHAVE = "mk_origem";
export const CAMPOS_ORIGEM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "referencia", "entrada"] as const;

export function guardarOrigem() {
  try {
    const q = new URLSearchParams(location.search);
    const temUtm = [...q.keys()].some((k) => k.startsWith("utm_"));
    if (sessionStorage.getItem(CHAVE) && !temUtm) return;
    const o: Record<string, string> = { entrada: location.pathname };
    for (const k of CAMPOS_ORIGEM) if (q.get(k)) o[k] = q.get(k)!.slice(0, 200);
    if (document.referrer && new URL(document.referrer).host !== location.host) o.referencia = new URL(document.referrer).host;
    sessionStorage.setItem(CHAVE, JSON.stringify(o));
  } catch {
    // navegador sem armazenamento: segue sem a origem
  }
}

export function lerOrigem(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE) ?? "{}");
  } catch {
    return {};
  }
}
