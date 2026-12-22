// Trilhas dos vídeos, feitas por código: som próprio, sem licença nem direito de terceiro. Saída: WAV estéreo de 16 bits.
export const MUSICAS = { "": "Sem música", calma: "Calma", animada: "Animada" } as const;
export type Musica = keyof typeof MUSICAS;
export const MUSICA_IDS = Object.keys(MUSICAS) as Musica[];

const HZ = 44_100;
const nota = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
// Lá menor 7, Fá maior 7, Dó maior 7, Sol: um acorde por compasso.
const ACORDES = [
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [48, 55, 59, 64],
  [55, 59, 62, 67],
];

/** A cada tempo da música, devolve a vez ao servidor: a conta é pesada e o site não pode parar. */
export async function trilha(qual: Exclude<Musica, "">, segundos: number): Promise<Buffer> {
  const n = Math.ceil(segundos * HZ);
  const e = new Float32Array(n);
  const d = new Float32Array(n);
  const animada = qual === "animada";
  const tempo = 60 / (animada ? 112 : 78);
  /** Soma um som que começa em `t` e dura `dur`; `lado` de -1 (esquerda) a 1 (direita). */
  const toca = (t: number, dur: number, lado: number, onda: (s: number) => number) => {
    const ini = Math.floor(t * HZ);
    const fim = Math.min(n, ini + Math.floor(dur * HZ));
    for (let i = Math.max(0, ini); i < fim; i++) {
      const v = onda((i - ini) / HZ);
      e[i] += v * (1 - Math.max(0, lado) * 0.6);
      d[i] += v * (1 + Math.min(0, lado) * 0.6);
    }
  };
  const seno = (f: number, s: number) => Math.sin(2 * Math.PI * f * s);
  // Ruído que se repete igual a cada geração.
  let semente = 7;
  const ruido = () => ((semente = (semente * 16807) % 2147483647) / 2147483647) * 2 - 1;

  for (let b = 0; b * tempo < segundos; b++) {
    await new Promise((ok) => setTimeout(ok));
    const t = b * tempo;
    const acorde = ACORDES[Math.floor(b / 4) % 4];
    if (b % 4 === 0) {
      const dur = tempo * 4.4;
      acorde.forEach((m, k) => toca(t, dur, k % 2 ? 0.5 : -0.5, (s) => 0.045 * Math.min(1, s / 0.5) * Math.min(1, (dur - s) / 0.6) * (seno(nota(m), s) + 0.5 * seno(nota(m) * 1.003, s) + 0.2 * seno(nota(m) * 2, s))));
    }
    const f = nota(acorde[0] - 12);
    if (animada || b % 2 === 0) toca(t + (animada ? tempo / 2 : 0), tempo * 0.9, 0, (s) => 0.16 * Math.min(1, s / 0.01) * Math.exp(-s * 4) * (seno(f, s) + 0.3 * seno(f * 2, s)));
    for (const meio of [0, 1]) {
      const m = acorde[(b * 2 + meio) % 4] + 12;
      toca(t + (meio * tempo) / 2, 0.7, meio ? 0.7 : -0.7, (s) => (animada ? 0.075 : 0.09) * Math.min(1, s / 0.004) * Math.exp(-s * 6) * (seno(nota(m), s) + 0.35 * seno(nota(m) * 2, s) * Math.exp(-s * 8)));
    }
    if (animada) {
      toca(t, 0.28, 0, (s) => 0.42 * Math.exp(-s * 14) * Math.sin(2 * Math.PI * (48 * s + 3.2 * (1 - Math.exp(-s * 32)))));
      let antes = 0;
      toca(t + tempo / 2, 0.06, 0.3, (s) => {
        const r = ruido();
        const agudo = r - antes;
        antes = r;
        return 0.045 * Math.exp(-s * 70) * agudo;
      });
    }
  }

  const b = Buffer.alloc(44 + n * 4);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 4, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(HZ, 24);
  b.writeUInt32LE(HZ * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const volta = Math.min(1, i / (HZ * 0.05), (n - i) / (HZ * 1.2));
    // tanh: segura os picos sem estalar.
    b.writeInt16LE(Math.round(Math.tanh(e[i] * 1.3) * volta * 32000), 44 + i * 4);
    b.writeInt16LE(Math.round(Math.tanh(d[i] * 1.3) * volta * 32000), 46 + i * 4);
  }
  return b;
}
