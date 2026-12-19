/*
 * Comentários em cima do protótipo (Mídia Kest). Uma linha no protótipo: <script src="https://ENDERECO-DA-AGENCIA/revisar.js" defer></script>
 * Só acorda dentro da tela de revisão da agência. Fora dela, não faz nada. Tire a linha antes de publicar o site.
 */
(() => {
  const agencia = new URL(document.currentScript.src).origin;
  if (window.parent === window) return;
  let comentando = false;
  let pontos = [];
  let camada;
  const avisa = (d) => window.parent.postMessage({ mk: 1, ...d }, agencia);
  const aqui = () => location.pathname + location.search;

  /** Caminho do elemento: para no primeiro id único. */
  const seletorDe = (el) => {
    const p = [];
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      if (e === document.body) {
        p.unshift("body");
        break;
      }
      if (e.id && document.querySelectorAll(`#${CSS.escape(e.id)}`).length === 1) {
        p.unshift(`#${CSS.escape(e.id)}`);
        break;
      }
      let n = 1;
      for (let i = e.previousElementSibling; i; i = i.previousElementSibling) if (i.tagName === e.tagName) n++;
      p.unshift(`${e.tagName.toLowerCase()}:nth-of-type(${n})`);
    }
    return p.join(">");
  };
  const acha = (s) => {
    try {
      return document.querySelector(s);
    } catch {
      return null;
    }
  };
  const desenha = () => {
    if (!camada) {
      camada = document.createElement("div");
      camada.style.cssText = "position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none";
      document.documentElement.append(camada);
    }
    const base = camada.getBoundingClientRect();
    camada.replaceChildren(
      ...pontos
        .filter((p) => p.caminho === aqui())
        .flatMap((p) => {
          const el = acha(p.seletor);
          const r = el && el.getBoundingClientRect();
          if (!r || (!r.width && !r.height)) return [];
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = p.n;
          b.setAttribute("aria-label", `Comentário ${p.n}`);
          b.style.cssText = `position:absolute;left:${r.left - base.left + r.width * p.rx - 15}px;top:${r.top - base.top + r.height * p.ry - 15}px;width:30px;height:30px;padding:0;border:2px solid #fff;border-radius:50%;background:${p.feita ? "#525d56" : "#0a0d0b"};color:#fff;font:700 14px/1 Arial,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.45);pointer-events:auto;cursor:pointer`;
          b.onclick = (e) => {
            e.stopPropagation();
            avisa({ tipo: "abrir", n: p.n });
          };
          return [b];
        }),
    );
  };

  addEventListener(
    "click",
    (e) => {
      if (!comentando || (camada && camada.contains(e.target))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const el = e.target.nodeType === 1 ? e.target : document.body;
      const r = el.getBoundingClientRect();
      const f = (v, t) => (t ? Math.min(1, Math.max(0, v / t)) : 0);
      avisa({ tipo: "ponto", caminho: aqui(), seletor: seletorDe(el), trecho: (el.innerText || el.alt || "").trim().replace(/\s+/g, " ").slice(0, 120), rx: f(e.clientX - r.left, r.width), ry: f(e.clientY - r.top, r.height), largura: innerWidth });
    },
    true,
  );
  addEventListener("submit", (e) => comentando && (e.preventDefault(), e.stopImmediatePropagation()), true);

  addEventListener("message", (e) => {
    if (e.origin !== agencia || e.source !== window.parent || !e.data || e.data.mk !== 1) return;
    const d = e.data;
    if (d.tipo === "estado") {
      comentando = Boolean(d.comentando);
      pontos = Array.isArray(d.pontos) ? d.pontos : [];
      document.documentElement.style.cursor = comentando ? "crosshair" : "";
      desenha();
    }
    if (d.tipo === "ir" && typeof d.caminho === "string" && new URL(d.caminho, location.origin).origin === location.origin) {
      if (d.caminho !== aqui()) return location.assign(d.caminho);
      const el = acha(d.seletor);
      if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  });

  // Troca de página sem recarregar (React Router, Next) e mudanças de tamanho.
  let antes = aqui();
  setInterval(() => {
    if (aqui() !== antes) {
      antes = aqui();
      avisa({ tipo: "pagina", caminho: antes });
    }
    desenha();
  }, 700);
  addEventListener("resize", desenha);
  avisa({ tipo: "pronto", caminho: aqui() });
})();
