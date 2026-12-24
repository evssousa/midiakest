// Os modelos da Base Kest que o cliente pode ver em /modelos e escolher no briefing. Só entra modelo construído e aprovado.
// O código é o do layout na Base Kest. O exemplo navegável, o vídeo e as fotos saem de scripts/make-modelos.mjs.
export interface Modelo {
  id: string;
  tipo: "landing" | "institucional" | "loja" | "portal" | "sistema";
  nome: string;
  /** O negócio inventado do exemplo. */
  exemplo: string;
  para: string;
  texto: string;
}

export const MODELOS: Modelo[] = [
  { id: "landing-reforma", tipo: "landing", nome: "Antes e depois", exemplo: "Estética automotiva", para: "Estética automotiva, reforma, jardinagem, limpeza", texto: "O carro começa coberto de poeira e fica limpo com a rolagem ou com o dedo. Depois a pessoa compara de perto e monta o próprio orçamento." },
  { id: "landing-prato", tipo: "landing", nome: "Prato", exemplo: "Nutricionista", para: "Nutrição, comida, doces e produtos redondos", texto: "O prato gira com a página e troca conforme o objetivo da pessoa. A mensagem do WhatsApp já sai escrita com o que ela escolheu." },
  { id: "institucional-mesa", tipo: "institucional", nome: "Mesa posta", exemplo: "Restaurante", para: "Restaurante, café, padaria, buffet", texto: "A mesa vista de cima passa do café ao jantar. A pessoa põe a própria mesa, escolhe dia e hora e pede a reserva pelo WhatsApp." },
  { id: "institucional-janelas", tipo: "institucional", nome: "Janelas", exemplo: "Clínica", para: "Clínica, salão, escritório, academia", texto: "Cada serviço é uma janela de foto que se abre. A pessoa vê quem atende em cada dia e pede o horário completando uma frase." },
];

export const modeloPorId = (id: unknown) => MODELOS.find((m) => m.id === id);
