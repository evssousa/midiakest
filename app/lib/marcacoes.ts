export interface Marcacao {
  id: number;
  /** Número que aparece no ponto. */
  n: number;
  caminho: string;
  seletor: string;
  trecho: string;
  rx: number;
  ry: number;
  largura: number;
  texto: string;
  enviada: boolean;
  feita: boolean;
}
