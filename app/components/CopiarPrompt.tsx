// Painel: o briefing em forma de prompt, pronto para colar em uma IA.
import { useRef, useState } from "react";

export function CopiarPrompt({ texto }: { texto: string }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [aviso, setAviso] = useState("");
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso("Copiado. Cole no Claude ou em outra IA.");
    } catch {
      const d = area.current?.closest("details");
      if (d) d.open = true;
      area.current?.select();
      setAviso("O navegador não deixou copiar. O texto está selecionado: use Ctrl+C.");
    }
  };
  return (
    <div className="grid gap-4 bg-verde p-6">
      <h2 className="t3">Começar com IA</h2>
      <p>O briefing já organizado em um prompt. Nome, contato e orçamento do cliente ficam de fora.</p>
      <button type="button" className="btn btn-preto mx-1 justify-self-start" onClick={copiar}>
        Copiar prompt
      </button>
      <p role="status" className="font-semibold empty:hidden">
        {aviso}
      </p>
      <details>
        <summary className="py-1 font-semibold underline underline-offset-4">Ler o prompt</summary>
        <textarea ref={area} readOnly value={texto} aria-label="Prompt do projeto" className="entrada mt-3 !field-sizing-fixed h-96 text-[0.95rem]" />
      </details>
    </div>
  );
}
