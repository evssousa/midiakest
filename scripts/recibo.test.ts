import assert from "node:assert/strict";
import { test } from "node:test";
import { porExtenso, textoRecibo } from "../app/lib/recibo.ts";
import { conferindoTudo, situacaoDoCliente } from "../app/lib/pedidos.ts";

test("valor por extenso, como num recibo", () => {
  for (const [c, t] of [
    [1, "um centavo"], [100, "um real"], [150, "um real e cinquenta centavos"], [12_000, "cento e vinte reais"], [10_000, "cem reais"],
    [75_000, "setecentos e cinquenta reais"], [100_000, "mil reais"], [102_000, "mil e vinte reais"], [150_000, "mil e quinhentos reais"],
    [123_456, "mil duzentos e trinta e quatro reais e cinquenta e seis centavos"], [2_000_000, "vinte mil reais"], [100_000_000, "um milhão de reais"],
  ] as const) assert.equal(porExtenso(c), t, String(c));
});

test("texto do recibo, com e sem o CPF do cliente", () => {
  const d = { numero: "MK1-3", valor: 75_000, descricao: "1ª parcela: início do projeto", protocolo: "MKABC123", pagoEm: "", forma: "Pix", cliente: { nome: "Ana Souza", documento: "52998224725" }, agencia: { nome: "X", documento: "52998224725", endereco: "" } };
  assert.equal(textoRecibo(d, "22/12/2026").replace(/\u00a0/g, " "), "Recebi de Ana Souza, CPF 529.982.247-25, a quantia de R$ 750 (setecentos e cinquenta reais), referente a “1ª parcela: início do projeto”, do pedido MKABC123, paga em 22/12/2026, por Pix.");
  assert.ok(textoRecibo({ ...d, cliente: { nome: "Ana", documento: "" }, forma: "" }, "1/1/2027").startsWith("Recebi de Ana, a quantia"));
});

test("o cliente lê o que fazer, e não a espera da agência", () => {
  assert.equal(situacaoDoCliente("parcela1").l, "Pague a 1ª parcela");
  // Depois do "Já paguei", a tela não pede o pagamento de novo.
  assert.deepEqual([situacaoDoCliente("parcela1", { conferindo: true }).l, situacaoDoCliente("parcela1", { conferindo: true }).vez], ["Conferindo o pagamento", "agencia"]);
  assert.equal(situacaoDoCliente("assinatura", { semTermo: true }).vez, "agencia");
  assert.equal(situacaoDoCliente("desenvolvimento", { conferindo: true }).l, "Em desenvolvimento");
  assert.equal(conferindoTudo([]), false);
  assert.equal(conferindoTudo([{ informadoEm: "2026-12-29" }, { informadoEm: null }]), false);
});
