// Enviar e mostrar arquivos nas conversas.
import { useEffect, useRef, useState } from "react";
import { ACEITA, ARQUIVO_MAX, ARQUIVOS_POR_ENVIO, erroArquivos, tamanhoLegivel, type Arquivo } from "~/lib/arquivos";

/** Guarda o que foi escolhido e confere antes de enviar. Escolher de novo soma, em vez de trocar. */
export function CampoArquivos({ versao = 0 }: { versao?: number }) {
  const campo = useRef<HTMLInputElement>(null);
  const [lista, setLista] = useState<File[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const trocar = (l: File[]) => {
    const e = erroArquivos(l);
    const vale = e ? lista : l;
    const d = new DataTransfer();
    for (const a of vale) d.items.add(a);
    if (campo.current) campo.current.files = d.files;
    setErro(e);
    setLista(vale);
  };
  useEffect(() => {
    if (!versao) return;
    setLista([]);
    setErro(null);
  }, [versao]);
  return (
    <div>
      <label className="relative inline-flex min-h-11 items-center gap-3 font-semibold underline decoration-verde decoration-2 underline-offset-[5px] has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-verde-escuro">
        Anexar arquivos
        <input ref={campo} type="file" name="arquivos" multiple accept={ACEITA} className="sr-only" aria-describedby="arquivos-ajuda" onChange={(e) => trocar([...lista, ...[...(e.target.files ?? [])].filter((n) => !lista.some((a) => a.name === n.name && a.size === n.size))])} />
      </label>
      <p id="arquivos-ajuda" className="text-[0.95rem] text-cinza">
        Fotos, PDF, documentos ou ZIP. Até {ARQUIVOS_POR_ENVIO} por vez, com {tamanhoLegivel(ARQUIVO_MAX)} cada.
      </p>
      {lista.length > 0 && (
        <ul className="mt-2 grid gap-1">
          {lista.map((a) => (
            <li key={`${a.name}${a.size}`} className="flex flex-wrap items-center gap-x-4 break-all">
              {a.name} <span className="text-cinza">{tamanhoLegivel(a.size)}</span>
              <button type="button" className="py-1 font-semibold underline underline-offset-4" aria-label={`Tirar ${a.name}`} onClick={() => trocar(lista.filter((x) => x !== a))}>
                Tirar
              </button>
            </li>
          ))}
        </ul>
      )}
      {erro && (
        <p role="alert" className="mt-2 font-semibold text-erro">
          {erro}
        </p>
      )}
    </div>
  );
}

export function Anexos({ arquivos }: { arquivos: Arquivo[] }) {
  if (!arquivos.length) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-3">
      {arquivos.map((a) => (
        <li key={a.id} className="max-w-full">
          <a href={`/arquivo/${a.id}`} target="_blank" rel="noreferrer" className="block">
            {a.imagem ? (
              <img src={`/arquivo/${a.id}?mini=1`} alt={a.nome} loading="lazy" className="h-40 w-auto max-w-full border border-linha bg-white object-contain" />
            ) : (
              <span className="block border-2 border-preto bg-white px-4 py-2.5">
                <span className="block font-semibold break-all underline underline-offset-4">{a.nome}</span>
                <span className="text-[0.95rem] text-cinza">Baixar, {tamanhoLegivel(a.tamanho)}</span>
              </span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}
