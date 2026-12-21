// Cenas da página inicial: monte seu site, letreiro, serviços, galeria e passos.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Form } from "react-router";
import { menosMovimento, useCena } from "~/lib/movimento";
import { PROCESSO, PROJETOS, TIPO_LABEL, type PreviewKind } from "~/lib/site";
import { useServicos } from "./Casca";
import { Link } from "./Elo";
import { Inclina, Titulo } from "./Movimento";
import { Preview } from "./Preview";
import { CardProjeto, Marca } from "./ui";

const ORDEM: PreviewKind[] = ["loja", "landing", "institucional", "sistema", "portal"];

/** Quanto falta rolar para a abertura sair da frente do "monte seu site". */
const coberta = () => (document.querySelector(".abre")?.getBoundingClientRect().bottom ?? 0) - innerHeight;

export function Monte() {
  const secao = useRef<HTMLElement>(null);
  const servicos = useServicos();
  const TIPOS = ORDEM.filter((t) => servicos.some((s) => s.tipo === t));
  const [tipo, setTipo] = useState<PreviewKind>(TIPOS[0]);
  const [nome, setNome] = useState("");
  const mexeu = useRef(false);

  // Quando a cena aparece, mostra cada tipo uma única vez e para; qualquer ação da pessoa encerra a demonstração.
  useEffect(() => {
    if (menosMovimento()) return;
    let n = 0;
    const t = setInterval(() => {
      if (mexeu.current || n === TIPOS.length) return clearInterval(t);
      const r = secao.current?.getBoundingClientRect();
      if (!r || coberta() > innerHeight * 0.5 || r.top > innerHeight * 0.6 || r.bottom < 0) return;
      setTipo(TIPOS[++n % TIPOS.length]);
    }, 3000);
    return () => clearInterval(t);
  }, []);
  const parar = () => {
    mexeu.current = true;
  };

  return (
    <section
      ref={secao}
      className="monte"
      onFocus={() => {
        // Chegou pelo teclado com a abertura ainda na frente: rola até a cena ficar livre.
        const falta = coberta();
        if (falta > 0) scrollBy({ top: falta, behavior: "instant" });
      }}
    >
      <div className="caixa monte-grade">
        <div>
          <Titulo className="t2">Veja o seu site tomar forma agora</Titulo>
          <Form viewTransition action="/briefing" className="mt-9 grid gap-7" onFocus={parar} onPointerDown={parar}>
            <label className="block">
              <span className="mb-1 block font-semibold">Nome da empresa</span>
              <input name="empresa" className="monte-nome" maxLength={60} placeholder="Digite aqui" autoComplete="organization" value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
            <fieldset>
              <legend className="mb-3 font-semibold">O que ela precisa</legend>
              <div className="flex flex-wrap gap-2">
                {TIPOS.map((t) => (
                  <label key={t} className="opcao">
                    <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} />
                    {TIPO_LABEL[t]}
                  </label>
                ))}
              </div>
            </fieldset>
            <button className="btn btn-preto ml-1 justify-self-start">Continuar no briefing</button>
          </Form>
        </div>
        <Inclina>
          <Preview kind={tipo} nome={nome} />
        </Inclina>
      </div>
    </section>
  );
}

/** Letreiro movido só pela rolagem (decorativo). */
export function Letreiro() {
  const { ref } = useCena<HTMLDivElement>("passa");
  const servicos = useServicos();
  const linha = (ini: number) =>
    [...servicos.slice(ini), ...servicos.slice(0, ini), ...servicos.slice(ini, ini + 2)].map((s, k) => (
      <span key={k}>
        {TIPO_LABEL[s.tipo]}
        <Marca className="claro" />
      </span>
    ));
  return (
    <div ref={ref} className="letreiro" aria-hidden="true">
      <div className="claro">{linha(0)}</div>
      <div className="claro">{linha(3)}</div>
    </div>
  );
}

export function Servicos() {
  const servicos = useServicos();
  const [ativo, setAtivo] = useState<number | null>(null);
  const [ultimo, setUltimo] = useState(0);
  const cartao = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 0, y: 0, ax: 0, ay: 0 });

  // A amostra persegue o cursor e se inclina conforme a velocidade.
  useEffect(() => {
    if (ativo === null) return;
    let q = 0;
    const laco = () => {
      const p = pos.current;
      const dx = p.ax - p.x;
      p.x += dx * 0.13;
      p.y += (p.ay - p.y) * 0.13;
      if (cartao.current) cartao.current.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0) translate(-50%,-50%) skewX(${Math.max(-12, Math.min(12, -dx * 0.06)).toFixed(2)}deg)`;
      q = requestAnimationFrame(laco);
    };
    q = requestAnimationFrame(laco);
    return () => cancelAnimationFrame(q);
  }, [ativo]);

  const tipo = (servicos[ultimo] ?? servicos[0]).tipo;
  return (
    <section className="faixa relative">
      <div className="caixa">
        <Titulo className="t2 max-w-[14ch]">Um projeto para cada fase do negócio</Titulo>
      </div>
      <ul
        className="servicos caixa mt-14"
        data-ativo={ativo !== null || undefined}
        onPointerLeave={() => setAtivo(null)}
        onPointerMove={(e) => {
          const p = pos.current;
          const linha = (e.target as Element).closest(".servico")?.getBoundingClientRect();
          const c = cartao.current;
          if (!linha || !c) return;
          // Acompanha o cursor na horizontal e fica fora da linha apontada, para não cobrir o nome nem o texto.
          const meiaL = c.offsetWidth / 2 + 16;
          const meiaA = c.offsetHeight / 2 - 10;
          p.ax = Math.min(innerWidth - meiaL, Math.max(meiaL, e.clientX));
          p.ay = linha.top + linha.height / 2 < innerHeight / 2 ? linha.bottom + meiaA : linha.top - meiaA;
          if (ativo === null) {
            p.x = p.ax;
            p.y = p.ay;
          }
        }}
      >
        {servicos.map((s, k) => (
          <li key={s.slug}>
            <Link
              to={`/servicos/${s.slug}`}
              className="servico"
              onPointerEnter={(e) => {
                if (e.pointerType === "touch" || menosMovimento()) return;
                setUltimo(k);
                setAtivo(k);
              }}
            >
              <h3>{TIPO_LABEL[s.tipo]}</h3>
              <p>{s.resumo}</p>
            </Link>
          </li>
        ))}
      </ul>
      <div ref={cartao} className="segue" data-on={ativo !== null || undefined} aria-hidden="true">
        <div><Preview kind={tipo} /></div>
      </div>
    </section>
  );
}

/** Galeria que anda na horizontal com a rolagem no computador; no celular, desliza com o dedo. */
export function Galeria() {
  const { ref } = useCena<HTMLElement>("preso");
  const itens = PROJETOS.slice(0, 6);
  return (
    <section ref={ref} className="galeria escuro" style={{ "--n": itens.length + 1 } as CSSProperties}>
      <div className="galeria-palco">
        <div className="caixa flex items-end justify-between gap-6">
          <Titulo className="t2">Alguns dos nossos projetos</Titulo>
        </div>
        <ul
          className="galeria-trilho"
          onFocus={(e) => {
            // Navegação por teclado: rola a página até o projeto focado aparecer.
            const li = (e.target as HTMLElement).closest("li");
            const s = ref.current;
            if (!li || !s || !(e.target as HTMLElement).matches(":focus-visible")) return;
            if (getComputedStyle(li.parentElement!).position !== "relative") return;
            const i = [...li.parentElement!.children].indexOf(li);
            const passo = li.offsetWidth + parseFloat(getComputedStyle(li.parentElement!).columnGap);
            const topo = s.getBoundingClientRect().top + scrollY;
            scrollTo({ top: topo + Math.min(i * passo, s.offsetHeight - innerHeight), behavior: "instant" });
          }}
        >
          {itens.map((p) => (
            <li key={p.id}>
              <CardProjeto p={p} />
            </li>
          ))}
          <li className="galeria-fim">
            <Link to="/portfolio">
              <span>Ver todo o portfólio</span>
              <Marca />
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}

export function Passos() {
  return (
    <section className="faixa">
      <div className="caixa passos">
        <div className="passos-titulo">
          <Titulo className="t2 max-w-[12ch]">Do briefing ao site no ar</Titulo>
          <p className="lide mt-6 text-cinza">Cinco passos, sempre com você sabendo em qual deles o projeto está.</p>
        </div>
        <ol>
          {PROCESSO.map((p, k) => (
            <li key={p.t} className="passo" style={{ "--i": k } as CSSProperties}>
              <span aria-hidden="true">{k + 1}</span>
              <div>
                <h3>{p.t}</h3>
                <p>{p.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
