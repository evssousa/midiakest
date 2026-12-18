// Prévia ilustrada que se monta conforme o tipo de projeto escolhido, com o nome que a pessoa digitou.
// É decorativa (aria-hidden). Medidas em em: 1em = 1/60 da largura, então escala sozinha.
import type { CSSProperties, ReactNode } from "react";
import type { PreviewKind } from "~/lib/site";

const i = (n: number, extra: CSSProperties = {}) => ({ "--i": n, ...extra }) as CSSProperties;
const fs = (em: number): CSSProperties => ({ fontSize: `${em}em` });
const Tx = ({ w }: { w: string }) => <span className="pv-tx" style={{ width: w }} />;

/** Forma com o corte da logo, usada no lugar de fotos. */
const Foto = ({ h, tom = 0, children }: { h: string; tom?: number; children?: ReactNode }) => (
  <div style={{ height: h, background: ["#0a0d0b", "#e8f7ea", "#c9ecce", "#14682e"][tom], display: "grid", placeItems: "center", overflow: "hidden" }}>{children}</div>
);
const Corte = ({ cor = "#62ce71", w = "7em", h = "11em" }) => <span style={{ width: w, height: h, background: cor, transform: "skewX(-40.8deg)" }} />;

const PRODUTOS: [string, string, ReactNode][] = [
  ["Camiseta", "R$ 59", <path key="a" d="M8 3 2 7l3 5 2-1v11h10V11l2 1 3-5-6-4c-1 3-7 3-8 0Z" />],
  ["Caneca", "R$ 39", <path key="b" d="M3 5h13v3h4c2 0 2 8-1 8h-3v4H3Zm13 5v4h2c1 0 1-4 0-4Z" />],
  ["Sacola", "R$ 45", <path key="c" d="M4 8h3c0-7 10-7 10 0h3l1 14H3Zm5 0h6c0-4-6-4-6 0Z" />],
  ["Boné", "R$ 69", <path key="d" d="M2 15C2 5 16 3 18 13l5 3c-1 3-5 2-8 1-5-1-9-1-13 1Z" />],
];

function Menu({ nome, itens, carrinho }: { nome: string; itens: string[]; carrinho?: boolean }) {
  return (
    <div style={i(0, { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "2em" })}>
      <b style={{ ...fs(2.1), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{nome}</b>
      <span style={{ ...fs(1.45), display: "flex", gap: "1.3em", whiteSpace: "nowrap", alignItems: "center" }}>
        {itens.map((x) => (
          <span key={x}>{x}</span>
        ))}
        {carrinho && <span className="pv-btn">Carrinho 2</span>}
      </span>
    </div>
  );
}

function Landing({ nome }: { nome: string }) {
  return (
    <>
      <b style={i(0, fs(2.1))}>{nome}</b>
      <div style={i(1, { display: "grid", gridTemplateColumns: "1.25fr 1fr", gap: "3em", alignItems: "center", background: "#0a0d0b", color: "#fff", padding: "1.8em 2.6em", margin: "0 -2.2em" })}>
        <div style={{ display: "grid", gap: "1.4em" }}>
          <b style={fs(3.3)}>Peça seu orçamento ainda hoje</b>
          <span style={{ ...fs(1.6), color: "#b4c0b8" }}>Atendimento rápido, direto com a {nome}.</span>
        </div>
        <div data-m style={i(4, { background: "#fff", color: "#0a0d0b", padding: "1.4em 1.6em", display: "grid", gap: "0.8em" })}>
          <b style={fs(1.8)}>Fale com a gente</b>
          {["Seu nome", "Seu WhatsApp"].map((x) => (
            <span key={x} className="pv-cx" style={{ padding: "0.5em 1em", color: "#525d56" }}>
              <span style={fs(1.4)}>{x}</span>
            </span>
          ))}
          <span className="pv-btn" style={{ ...fs(1.6), textAlign: "center", justifySelf: "stretch" }}>Quero meu orçamento</span>
        </div>
      </div>
      <div style={i(6, { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "2em" })}>
        {["Resposta rápida", "Preço combinado", "Perto de você"].map((x) => (
          <div key={x} style={{ display: "grid", gap: "0.9em" }}>
            <span style={{ width: "2.6em", height: "2.6em", background: "#62ce71", transform: "skewX(-14deg)" }} />
            <b style={fs(1.7)}>{x}</b>
            <Tx w="100%" />
            <Tx w="70%" />
          </div>
        ))}
      </div>
    </>
  );
}

function Institucional({ nome }: { nome: string }) {
  return (
    <>
      <Menu nome={nome} itens={["Início", "Sobre", "Serviços", "Contato"]} />
      <div style={i(1, { display: "grid", gridTemplateColumns: "1fr 1.1fr", background: "#e8f7ea" })}>
        <div style={{ padding: "2.4em", display: "grid", gap: "1.3em", alignContent: "center" }}>
          <b style={fs(3.2)}>Conheça a {nome}</b>
          <Tx w="95%" />
          <Tx w="75%" />
          <span data-m className="pv-btn" style={i(4, { fontSize: "1.5em" })}>Nossos serviços</span>
        </div>
        <Foto h="19em" tom={3}>
          <span style={{ display: "flex" }}>
            <Corte w="6em" h="26em" />
            <Corte w="6em" h="26em" cor="#fff" />
          </span>
        </Foto>
      </div>
      <div style={i(5, { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "1.6em" })}>
        {["Quem somos", "O que fazemos", "Onde estamos"].map((x) => (
          <div key={x} className="pv-cx" style={{ padding: "1.5em", display: "grid", gap: "1em" }}>
            <b style={fs(1.7)}>{x}</b>
            <Tx w="100%" />
            <Tx w="85%" />
            <Tx w="55%" />
          </div>
        ))}
      </div>
    </>
  );
}

function Loja({ nome }: { nome: string }) {
  return (
    <>
      <Menu nome={nome} itens={["Novidades", "Ofertas"]} carrinho />
      <div style={i(1, { background: "#62ce71", padding: "1.5em 2em", display: "flex", justifyContent: "space-between", alignItems: "center" })}>
        <b style={fs(2.5)}>Coleção nova na loja</b>
        <span style={{ ...fs(1.5), background: "#0a0d0b", color: "#fff", padding: "0.55em 1.1em", fontWeight: 700 }}>Ver tudo</span>
      </div>
      <div style={{ ...i(2), display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "1.4em" }}>
        {PRODUTOS.map(([n, p, d], k) => (
          <div key={n} data-m style={i(k + 3, { display: "grid", gap: "0.8em" })}>
            <Foto h="13em" tom={k % 2 ? 2 : 1}>
              <svg viewBox="0 0 24 24" style={{ width: "7em" }} fill="#0a0d0b">{d}</svg>
            </Foto>
            <span style={fs(1.5)}>{n}</span>
            <b style={fs(1.9)}>{p}</b>
            <span className="pv-btn" style={{ ...fs(1.35), justifySelf: "stretch", textAlign: "center", padding: "0.55em 0" }}>Comprar</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Sistema({ nome }: { nome: string }) {
  const barras = [38, 55, 46, 72, 60, 88, 78];
  return (
    <div style={i(0, { display: "grid", gridTemplateColumns: "13em 1fr", margin: "-1.8em -2.2em", height: "39em" })}>
      <div style={{ background: "#0a0d0b", color: "#fff", padding: "1.8em 1.4em", display: "grid", gap: "0.5em", alignContent: "start" }}>
        <b style={{ ...fs(1.7), marginBottom: "0.8em", overflowWrap: "anywhere" }}>{nome}</b>
        {["Painel", "Agenda", "Clientes", "Pedidos", "Relatórios"].map((x, k) => (
          <span key={x} style={{ background: k ? "transparent" : "#62ce71", color: k ? "#b4c0b8" : "#0a0d0b", padding: "0.75em 1em" }}>
            <span style={{ ...fs(1.45), fontWeight: 600 }}>{x}</span>
          </span>
        ))}
      </div>
      <div style={{ padding: "1.8em 2em", display: "grid", gap: "1.5em", alignContent: "start" }}>
        <b data-m style={i(1, fs(2.3))}>Painel da semana</b>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "1.2em" }}>
          {[["Agendamentos", "32"], ["Pedidos", "18"], ["Clientes novos", "7"]].map(([a, b], k) => (
            <div key={a} data-m className="pv-cx" style={i(k + 2, { padding: "1.1em 1.3em" })}>
              <div style={{ ...fs(1.3), color: "#525d56" }}>{a}</div>
              <b style={fs(2.9)}>{b}</b>
            </div>
          ))}
        </div>
        <div data-m className="pv-cx" style={i(5, { height: "11em", padding: "1.2em", display: "flex", alignItems: "flex-end", gap: "1em" })}>
          {barras.map((b, k) => (
            <span key={k} style={{ flex: 1, height: `${b}%`, background: k === 5 ? "#62ce71" : "#c9ecce" }} />
          ))}
        </div>
        {[["09:00", "Ana, primeira visita"], ["10:30", "Bruno, retorno"]].map(([h, t], k) => (
          <div key={h} data-m style={i(6 + k, { display: "flex", gap: "1.5em", borderTop: "0.12em solid #d5ddd7", paddingTop: "0.9em" })}>
            <b style={fs(1.4)}>{h}</b>
            <span style={fs(1.4)}>{t}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Portal({ nome }: { nome: string }) {
  return (
    <>
      <Menu nome={nome} itens={["Notícias", "Guias", "Vídeos"]} />
      <div style={i(1, { display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: "1.8em" })}>
        <div style={{ display: "grid", gap: "1.1em", alignContent: "start" }}>
          <Foto h="14em">
            <span style={{ display: "flex" }}>
              <Corte w="7em" h="22em" cor="#14682e" />
              <Corte w="7em" h="22em" />
            </span>
          </Foto>
          <b style={fs(2.6)}>A notícia mais importante do dia fica aqui</b>
          <Tx w="90%" />
        </div>
        <div style={{ display: "grid", gap: "1.2em", alignContent: "start" }}>
          <b style={fs(1.7)}>Mais lidas</b>
          {["Guia para quem está começando", "O que muda a partir de agora", "Entrevista da semana"].map((x, k) => (
            <div key={x} data-m style={i(k + 3, { borderTop: "0.15em solid #0a0d0b", paddingTop: "0.9em" })}>
              <b style={fs(1.65)}>{x}</b>
            </div>
          ))}
        </div>
      </div>
      <div style={i(6, { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "1.4em" })}>
        {[1, 2, 3].map((t) => (
          <div key={t} style={{ display: "grid", gap: "0.9em" }}>
            <Foto h="6.5em" tom={t} />
            <Tx w="100%" />
            <Tx w="60%" />
          </div>
        ))}
      </div>
    </>
  );
}

const TELAS = { landing: Landing, institucional: Institucional, loja: Loja, sistema: Sistema, portal: Portal };

const endereco = (nome: string) =>
  nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 28) || "suaempresa";

export function Preview({ kind, nome }: { kind: PreviewKind; nome?: string }) {
  const n = nome?.trim() || "Sua empresa";
  const Tela = TELAS[kind];
  return (
    <div className="pv" aria-hidden="true">
      <div className="pv-corpo">
        <div className="pv-barra">
          <span className="pv-ponto" />
          <span className="pv-ponto" />
          <span className="pv-ponto" />
          <span className="pv-url">
            <span>{endereco(n)}.com.br</span>
          </span>
        </div>
        <div className="pv-tela" key={kind}>
          <Tela nome={n} />
        </div>
      </div>
    </div>
  );
}
