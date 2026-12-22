// Chamada ao Gemini (cota grátis) usada pelo Assistente e pelas sugestões de texto dos posts. Sem chave, devolve null.
// Na cota grátis o Google pode ler e usar o que recebe: quem chama manda só texto sem dado pessoal.

// A cota grátis é por modelo: quando um esgota, o próximo assume. Ordem medida em 2026-12-19: os três primeiros respondem em
// 1 a 2 s; o 3.6 e o 3.8 viviam congestionados na cota grátis, então só o 3.6 fica, por último.
const MODELOS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-3.6-flash"];
/** Até quando cada modelo fica fora da fila. */
const descanso = new Map<string, number>();

/**
 * Manda `corpo` (generateContent, com resposta em JSON) aos modelos, na ordem, até um responder algo que `ler` aceite.
 * `ler` recebe o JSON já lido (ou null) e devolve o resultado, ou null para tentar o próximo modelo.
 * `primeiro`: modelo que passa à frente da fila, quando a escrita importa mais que a pressa.
 * Erros vão para o log com o `rotulo`, sem a chave e sem o texto.
 */
export async function gemini<T>(rotulo: string, corpo: object, ler: (o: any) => T | null, { total = 14_000, porModelo = 6_000, primeiro = "" } = {}): Promise<T | null> {
  const chave = process.env.GEMINI_API_KEY?.trim();
  if (!chave) return null;
  const fim = Date.now() + total;
  const texto = JSON.stringify(corpo);
  for (const modelo of primeiro ? [primeiro, ...MODELOS.filter((m) => m !== primeiro)] : MODELOS) {
    if ((descanso.get(modelo) ?? 0) > Date.now()) continue;
    const resta = fim - Date.now();
    if (resta < 2000) break;
    try {
      // GEMINI_URL só existe para os testes apontarem para um servidor simulado.
      const r = await fetch(`${process.env.GEMINI_URL || "https://generativelanguage.googleapis.com"}/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": chave, "Content-Type": "application/json" },
        body: texto,
        signal: AbortSignal.timeout(Math.min(porModelo, resta)),
      });
      if (!r.ok) {
        const erro = await r.text().catch(() => "");
        // Cota do dia, modelo que saiu do ar ou chave recusada: não adianta insistir logo.
        const longo = r.status < 429 || /PerDay/i.test(erro);
        descanso.set(modelo, Date.now() + (longo ? 3600_000 : 60_000));
        console.error(`[${rotulo}] ${modelo}: erro ${r.status}${longo ? ", volta em 1 h" : ""}`);
        continue;
      }
      const j = (await r.json()) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
      const c = j.candidates?.[0];
      if (c?.finishReason !== "STOP") throw new Error(`parou por ${c?.finishReason ?? "motivo desconhecido"}`);
      let o: unknown = null;
      try {
        o = JSON.parse((c.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join(""));
      } catch {
        // tratado abaixo, sem levar o texto para o log
      }
      const v = ler(o);
      if (v === null) throw new Error("resposta fora do formato");
      return v;
    } catch (e) {
      const demorou = (e as Error).name === "TimeoutError";
      if (demorou) descanso.set(modelo, Date.now() + 60_000);
      console.error(`[${rotulo}] ${modelo}: ${demorou ? "sem resposta a tempo" : (e as Error).message.slice(0, 120)}`);
    }
  }
  return null;
}
/** Para os testes. */
export const limparDescanso = () => descanso.clear();
