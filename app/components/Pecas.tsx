// Painel: o que a Base Kest já tem pronto para este pedido, e o arquivo que monta o site.
import type { PecasDoPedido } from "~/lib/pecas";

const lista = new Intl.ListFormat("pt-BR");

export function Pecas({ p }: { p: PecasDoPedido }) {
  const total = p.prontos.length + p.faltam.length;
  return (
    <div className="grid gap-4 border-2 border-preto p-6">
      <h2 className="t3">Peças prontas</h2>
      <p>{p.exclusivo ? `Visual exclusivo: desenho criado do zero${p.layout ? ", sobre a estrutura em branco da Base Kest" : ""}.` : p.escolhido ? `O cliente escolheu o modelo ${p.escolhido}. O pedido.json já leva a escolha.` : p.layout ? `${p.modelos.length === 1 ? "Modelo pronto" : "Modelos prontos"} para este tipo de site: ${lista.format(p.modelos)}.` : "Este tipo de site ainda não tem layout padrão: começa do zero."}</p>
      {total > 0 && (
        <p>
          <strong className="font-semibold">
            {p.prontos.length} de {total} {total === 1 ? "sistema pronto" : "sistemas prontos"}.
          </strong>{" "}
          {p.faltam.length > 0 && `${p.faltam.length === 1 ? "Falta" : "Faltam"}: ${lista.format(p.faltam)}.`}
        </p>
      )}
      {p.trabalho.length > 0 && <p>Também foi pedido: {lista.format(p.trabalho)}.</p>}
      {p.layout && (
        <>
          <a className="btn btn-preto mx-1 justify-self-start" download="pedido.json" href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(p.pedido, null, 2))}`}>
            Baixar pedido.json
          </a>
          <p className="text-cinza">Sem contato nem orçamento do cliente. Salve na pasta midiakest/base e rode lá:</p>
          <code className="bg-menta px-3 py-2 font-sans break-words">npm run novo-site -- pedido.json</code>
          {p.modelos.length > 1 && !p.exclusivo && !p.escolhido && <p className="text-cinza">Para escolher o modelo: --layout {p.modelos[1]} no fim do comando.</p>}
        </>
      )}
    </div>
  );
}
