// Nota do atendimento, depois que o chamado é resolvido.
import { Form, useNavigation } from "react-router";

const NOTAS = ["Muito ruim", "Ruim", "Regular", "Bom", "Muito bom"];

export function Avaliar({ nota }: { nota: number | null }) {
  const ocupado = useNavigation().state !== "idle";
  if (nota) return <p className="mb-10 bg-menta p-5 font-semibold">Obrigado! Você avaliou o atendimento com nota {nota}.</p>;
  return (
    <Form method="post" className="mb-10 grid gap-5 bg-menta p-6">
      <input type="hidden" name="acao" value="avaliar" />
      <fieldset>
        <legend className="t3 mb-4 font-medium">Como foi o atendimento?</legend>
        <div className="flex flex-wrap gap-2.5">
          {NOTAS.map((l, i) => (
            <label key={l} className="escolha bg-white">
              <input type="radio" name="nota" value={i + 1} required />
              <strong>{i + 1}</strong> {l}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        <span className="mb-2 block font-semibold">Quer contar o motivo? (opcional)</span>
        <textarea name="texto" maxLength={1000} rows={2} className="entrada !min-h-20" />
      </label>
      <button className="btn btn-preto ml-1 justify-self-start" disabled={ocupado}>
        Enviar nota
      </button>
    </Form>
  );
}
