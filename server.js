// Entrada de produção: define NODE_ENV antes de carregar o React (por isso o import dinâmico).
process.env.NODE_ENV ??= "production";

import("./server-app.js").catch((err) => {
  console.error("[midiakest] falha ao iniciar:", err);
  process.exit(1);
});
