// Ligar e desligar a confirmação em duas etapas, na tela Conta do painel.
import { Form, useNavigation } from "react-router";
import { Aviso, Campo } from "./Painel";

export interface Preparo {
  segredo: string;
  qr: string;
}
interface Props {
  ligada: boolean;
  obrigatoria: boolean;
  preparo: Preparo | null;
  codigos: string[] | null;
  erro: string;
}
export function DuasEtapas({ ligada, obrigatoria, preparo, codigos, erro }: Props) {
  const ocupado = useNavigation().state !== "idle";
  return (
    <section className="max-w-[32rem]">
      <h2 className="t3">Confirmação em duas etapas</h2>
      {codigos ? (
        <div className="mt-4 border-2 border-preto p-5">
          <p className="font-semibold">Está ligada. Guarde estes códigos de emergência.</p>
          <p className="mt-2">Cada um entra uma vez, no lugar do código do aplicativo, se você perder o celular. Eles só aparecem agora.</p>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-lg font-semibold tabular-nums">
            {codigos.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      ) : ligada ? (
        <Form key="desligar" method="post" className="mt-4 grid gap-5">
          <input type="hidden" name="acao" value="2e-desligar" />
          <p>
            <strong className="text-verde-escuro">Ligada.</strong> Ao entrar, o painel pede o código do seu aplicativo.
          </p>
          {obrigatoria ? (
            <p className="text-cinza">A agência exige esta proteção de toda a equipe, então ela não pode ser desligada por aqui.</p>
          ) : (
            <>
              <Campo rotulo="Código do aplicativo, para desligar" name="codigo" autoComplete="one-time-code" maxLength={12} required />
              <button className="justify-self-start py-2 font-semibold text-erro underline underline-offset-4" disabled={ocupado}>
                Desligar
              </button>
            </>
          )}
          <Aviso erro={erro} />
        </Form>
      ) : preparo ? (
        <Form key="ligar" method="post" className="mt-4 grid gap-5">
          <input type="hidden" name="acao" value="2e-ligar" />
          <input type="hidden" name="segredo" value={preparo.segredo} />
          <ol className="grid list-decimal gap-3 pl-5">
            <li>Instale no celular um aplicativo autenticador, como o Google Authenticator ou o Microsoft Authenticator.</li>
            <li>No aplicativo, adicione uma conta e aponte a câmera para o desenho abaixo.</li>
            <li>Digite aqui os 6 números que aparecerem.</li>
          </ol>
          <div className="w-56 border-2 border-linha [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" role="img" aria-label="QR code para o aplicativo autenticador" dangerouslySetInnerHTML={{ __html: preparo.qr }} />
          <p className="text-[0.95rem] text-cinza">
            Sem câmera? Digite esta chave no aplicativo: <strong className="break-all text-preto">{preparo.segredo.match(/.{4}/g)!.join(" ")}</strong>
          </p>
          <Campo rotulo="Código de 6 números" name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required />
          <Aviso erro={erro} />
          <button className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
            Ligar a proteção
          </button>
        </Form>
      ) : (
        <Form key="preparar" method="post" className="mt-4 grid gap-5">
          <input type="hidden" name="acao" value="2e-preparar" />
          {obrigatoria && <p className="border-l-8 border-erro bg-menta p-4 font-semibold">A agência exige esta proteção. O resto do painel abre depois que você ligar.</p>}
          <p className="text-cinza">Além da senha, o painel pede um código que muda a cada 30 segundos no seu celular. Assim, uma senha descoberta não basta para entrar.</p>
          <button className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
            Começar
          </button>
        </Form>
      )}
    </section>
  );
}
