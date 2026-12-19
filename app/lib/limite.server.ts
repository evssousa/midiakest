/** Limite por pessoa, na memória: devolve uma função que conta o uso e diz se passou de `max` dentro da janela. */
export function limite(max: number, janela: number) {
  const usos = new Map<string, number[]>();
  return (quem: string) => {
    const agora = Date.now();
    for (const [k, l] of usos) if (l.every((t) => agora - t > janela)) usos.delete(k);
    const l = (usos.get(quem) ?? []).filter((t) => agora - t < janela);
    if (l.length >= max) return true;
    usos.set(quem, [...l, agora]);
    return false;
  };
}
