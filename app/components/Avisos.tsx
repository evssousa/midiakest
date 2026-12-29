// Ligar e desligar os avisos neste aparelho (notificação do navegador).
import { useEffect, useState } from "react";

type Lado = "cliente" | "agencia";
type Estado = "carregando" | "sem-suporte" | "iphone" | "negado" | "desligado" | "ligado";
const marca = (l: Lado) => `mk_avisos_${l}`;

const guardado = (l: Lado) => {
  try {
    return localStorage.getItem(marca(l)) ?? "";
  } catch {
    return "";
  }
};
const guardar = (l: Lado, v: string) => {
  try {
    if (v) localStorage.setItem(marca(l), v);
    else localStorage.removeItem(marca(l));
  } catch {
    // sem armazenamento: o aviso funciona, só não é lembrado ao sair
  }
};
/** Endereço deste aparelho, para o servidor esquecer dele ao sair da conta. */
export const aparelhoLigado = (l: Lado) => guardado(l);

const chaveEmBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function registrar(lado: Lado): Promise<boolean> {
  const { chave } = (await (await fetch("/avisos")).json()) as { chave: string };
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const opcoes = { userVisibleOnly: true, applicationServerKey: chaveEmBytes(chave) };
  const s = await reg.pushManager.subscribe(opcoes).catch(async () => {
    // Inscrição antiga, feita com outra chave.
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    return reg.pushManager.subscribe(opcoes);
  });
  const r = await fetch("/avisos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lado, aparelho: s.toJSON() }) });
  if (r.ok) guardar(lado, s.endpoint);
  return r.ok;
}

function useAvisos(lado: Lado) {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [erro, setErro] = useState("");
  useEffect(() => {
    const iphone = /iPhone|iPad/.test(navigator.userAgent);
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setEstado(iphone ? "iphone" : "sem-suporte");
    if (Notification.permission === "denied") return setEstado("negado");
    const ligado = Notification.permission === "granted" && guardado(lado);
    setEstado(ligado ? "ligado" : "desligado");
    // Uma vez por visita, confirma a inscrição: o navegador pode trocar o endereço do aparelho.
    if (ligado && !sessionStorage.getItem(marca(lado))) {
      sessionStorage.setItem(marca(lado), "1");
      registrar(lado).catch(() => {});
    }
  }, [lado]);
  const ligar = async () => {
    setErro("");
    try {
      const p = await Notification.requestPermission();
      if (p !== "granted") return setEstado(p === "denied" ? "negado" : "desligado");
      setEstado("carregando");
      if (!(await registrar(lado))) throw new Error();
      setEstado("ligado");
    } catch {
      setEstado("desligado");
      setErro("Não foi possível ligar os avisos agora. Confira a internet e tente de novo.");
    }
  };
  const desligar = async () => {
    const aparelho = guardado(lado);
    guardar(lado, "");
    setEstado("desligado");
    await fetch("/avisos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lado, desligar: aparelho }) }).catch(() => {});
  };
  return { estado, erro, ligar, desligar };
}

const NEGADO = "Os avisos deste site estão bloqueados no navegador. Para liberar, toque no ícone ao lado do endereço, abra as permissões e permita as notificações.";
const IPHONE = "No iPhone, primeiro coloque este site na tela de início: toque em Compartilhar, depois em Adicionar à Tela de Início. Abra por lá, volte a esta página e ligue os avisos.";

/** Bloco completo, na tela Conta. */
export function AvisosConta({ lado }: { lado: Lado }) {
  const { estado, erro, ligar, desligar } = useAvisos(lado);
  return (
    <section className="max-w-[32rem]">
      <h2 className="t3">Avisos neste aparelho</h2>
      <p className="mt-3 text-cinza">{lado === "cliente" ? "Receba uma notificação quando a agência responder, enviar a prévia do site ou gerar uma cobrança." : "Receba uma notificação quando um cliente escrever, responder uma proposta, pagar ou quando algo estiver com você."}</p>
      <div className="mt-5" role="status">
        {estado === "ligado" ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <p className="font-semibold text-verde-escuro">Avisos ligados</p>
            <button type="button" className="py-2 font-semibold underline underline-offset-4" onClick={desligar}>
              Desligar
            </button>
          </div>
        ) : estado === "negado" || estado === "iphone" || estado === "sem-suporte" ? (
          <p className="bg-menta p-5">{estado === "negado" ? NEGADO : estado === "iphone" ? IPHONE : "Este navegador não recebe avisos. Use o Chrome, o Edge, o Firefox ou o Safari atualizado."}</p>
        ) : (
          <button type="button" className="btn btn-preto ml-1" onClick={ligar} disabled={estado === "carregando"}>
            Ligar avisos
          </button>
        )}
      </div>
      {erro && (
        <p role="alert" className="mt-3 font-semibold text-erro">
          {erro}
        </p>
      )}
    </section>
  );
}

/** Convite curto no topo dos painéis. Some quando a pessoa liga ou dispensa. */
export function ConviteAvisos({ lado }: { lado: Lado }) {
  const { estado, erro, ligar } = useAvisos(lado);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    try {
      setVisivel(!localStorage.getItem(`${marca(lado)}_nao`));
    } catch {
      // sem armazenamento: não insiste
    }
  }, [lado]);
  if (!visivel || (estado !== "desligado" && !erro)) return null;
  return (
    <aside className="bg-menta print:hidden" aria-label="Avisos">
      <div className="caixa flex flex-wrap items-center gap-x-7 gap-y-2 py-3">
        <p>{erro || (lado === "cliente" ? "Quer saber na hora quando a agência responder?" : "Quer ser avisado quando um cliente escrever?")}</p>
        <button type="button" className="btn btn-preto btn-p ml-1" onClick={ligar}>
          Ligar avisos
        </button>
        <button
          type="button"
          className="py-2 font-semibold underline underline-offset-4"
          onClick={() => {
            setVisivel(false);
            try {
              localStorage.setItem(`${marca(lado)}_nao`, "1");
            } catch {
              // fica só nesta tela
            }
          }}
        >
          Agora não
        </button>
      </div>
    </aside>
  );
}
