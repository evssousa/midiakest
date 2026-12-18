// A logo em 3D da abertura. Carregado só no navegador, depois da página pronta (import dinâmico em Abertura.tsx).
import {
  AmbientLight, Color, DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, MathUtils, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, Object3D, PerspectiveCamera, PMREMGenerator, PointLight, Scene, Shape, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MARCA_A, MARCA_B } from "./marca";

const ESCALA = 1 / 110;
const VERDE = 0x62ce71;

function forma(pontos: string) {
  const s = new Shape();
  pontos.split(" ").forEach((p, i) => {
    const [x, y] = p.split(",").map(Number);
    const a = [(x - 246) * ESCALA, (179 - y) * ESCALA] as const;
    if (i) s.lineTo(...a);
    else s.moveTo(...a);
  });
  s.closePath();
  return s;
}

const suave = (a: number, b: number, v: number) => {
  const t = MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const sai = (t: number) => 1 - (1 - MathUtils.clamp(t, 0, 1)) ** 4;

interface Opcoes {
  canvas: HTMLCanvasElement;
  /** Progresso da rolagem da cena, 0 a 1. */
  progresso: () => number;
  parado: boolean;
  pronto: () => void;
}

export function montarLogo3d({ canvas, progresso, parado, pronto }: Opcoes) {
  const caixa = canvas.parentElement!;
  const pequeno = innerWidth < 768;
  const r = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  r.setPixelRatio(Math.min(devicePixelRatio, pequeno ? 1.5 : 1.75));
  r.toneMapping = NeutralToneMapping;

  const cena = new Scene();
  const pmrem = new PMREMGenerator(r);
  const ambiente = pmrem.fromScene(new RoomEnvironment(), 0.03);
  cena.environment = ambiente.texture;
  cena.environmentIntensity = 0.62;
  const camera = new PerspectiveCamera(35, 1, 0.1, 60);

  cena.add(new AmbientLight(0xffffff, 0.08));
  const sol = new DirectionalLight(0xffffff, 1.15);
  sol.position.set(-3, 5, 6);
  const contra = new DirectionalLight(VERDE, 2.4);
  contra.position.set(4, -3, -4);
  const lanterna = new PointLight(0xffffff, 11, 14); // acompanha o mouse
  lanterna.position.set(0, 0, 4);
  cena.add(sol, contra, lanterna);

  // ── As duas metades ──
  const opc = { depth: 0.62, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.07, bevelSegments: 5, steps: 1 };
  const geo = [MARCA_A, MARCA_B].map((m) => new ExtrudeGeometry(forma(m), opc).translate(0, 0, -0.31));
  const mat = [VERDE, 0xffffff].map((color) => new MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }));
  const a = new Mesh(geo[0], mat[0]);
  const b = new Mesh(geo[1], mat[1]);
  const logo = new Group();
  logo.add(a, b);
  cena.add(logo);

  // ── Lascas com o mesmo corte da logo, em volta ──
  const n = pequeno ? 30 : 70;
  const lasca = new Shape();
  lasca.moveTo(-0.11, -0.08);
  lasca.lineTo(0.03, -0.08);
  lasca.lineTo(0.11, 0.08);
  lasca.lineTo(-0.03, 0.08);
  lasca.closePath();
  const geoLasca = new ExtrudeGeometry(lasca, { depth: 0.035, bevelEnabled: false });
  const matLasca = new MeshStandardMaterial({ roughness: 0.4, metalness: 0.1 });
  const lascas = new InstancedMesh(geoLasca, matLasca, n);
  lascas.frustumCulled = false;
  const cores = [new Color(VERDE), new Color(0xffffff), new Color(0x2b5c36), new Color(0x3a453e)];
  let semente = 7;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const dados = Array.from({ length: n }, (_, i) => {
    lascas.setColorAt(i, cores[Math.floor(acaso() * cores.length)]);
    const ang = acaso() * Math.PI * 2;
    const raio = 2.6 + acaso() * 4.2;
    const x = Math.cos(ang) * raio * 1.35;
    let y = Math.sin(ang) * raio * 0.75;
    if (y < -1 && (pequeno || x < 0.5)) y = -y; // longe do texto e do botão
    return { x, y, z: -5 + acaso() * 6.5, s: 0.45 + acaso() * 1.2, g: acaso() * 6.28, v: 0.2 + acaso() * 0.6 };
  });
  cena.add(lascas);
  const boneco = new Object3D();

  // ── Tamanho ──
  let largura = 1;
  const medir = () => {
    const { clientWidth: w, clientHeight: h } = caixa;
    if (!w || !h) return;
    r.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    largura = 2 * 9 * Math.tan(MathUtils.degToRad(17.5)) * camera.aspect;
  };
  const ro = new ResizeObserver(() => {
    medir();
    if (parado) desenhar(1.8, 0);
  });

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
  };

  function desenhar(t: number, dt: number) {
    const p = parado ? 0 : progresso();
    const k = 1 - Math.exp(-dt * 4);
    mouse.sx += (mouse.x - mouse.sx) * k;
    mouse.sy += (mouse.y - mouse.sy) * k;

    const entra = sai(t / 1.5);
    const trava = sai((t - 0.9) / 0.9); // pulso quando as metades se encaixam
    const abre = suave(0.04, 0.62, p);
    const folga = (1 - entra) * 5.5 + Math.sin(Math.min(1, trava) * Math.PI) * 0.16 + 0.025 + Math.sin(t * 0.9) * 0.022 + abre * 4.6;

    // Afasta cada metade na perpendicular do corte (40,8°).
    a.position.set(-folga * 0.76, -folga * 0.34, abre * 1.2);
    b.position.set(folga * 0.76, folga * 0.34, -abre * 0.4);
    a.rotation.set((1 - entra) * 1.6, (1 - entra) * -2.6 - abre * 0.9, abre * 0.25);
    b.rotation.set((1 - entra) * -1.6, (1 - entra) * 2.6 - abre * 0.9, abre * 0.25);

    const e = Math.min(1, (largura * 0.84) / 4.4);
    logo.scale.setScalar(e);
    logo.rotation.y = -0.34 + Math.sin(t * 0.45) * 0.16 + mouse.sx * 0.55 + abre * 0.34;
    logo.rotation.x = 0.1 + Math.cos(t * 0.38) * 0.05 + mouse.sy * 0.3;
    logo.position.y = Math.sin(t * 0.7) * 0.05;

    camera.position.set(mouse.sx * 0.25, -mouse.sy * 0.15, 9 - suave(0, 0.8, p) * 8.2);
    lanterna.position.set(mouse.sx * 4, -mouse.sy * 2.6, 3.6);

    const vida = sai((t - 0.8) / 1.6);
    for (let i = 0; i < n; i++) {
      const d = dados[i];
      boneco.position.set(d.x * e * vida + mouse.sx * d.z * 0.06, (d.y * vida + Math.sin(t * d.v + d.g) * 0.22) * (0.5 + e / 2), d.z * vida);
      boneco.rotation.set(t * d.v * 0.5 + d.g, t * d.v * 0.7, d.g);
      boneco.scale.setScalar(d.s * vida + 0.0001);
      boneco.updateMatrix();
      lascas.setMatrixAt(i, boneco.matrix);
    }
    lascas.instanceMatrix.needsUpdate = true;
    r.render(cena, camera);
  }

  // Só desenha com a cena na tela e a aba visível.
  let quadro = 0;
  let visivel = true;
  let t = 0;
  let antes = performance.now();
  const laco = (agora: number) => {
    const dt = Math.min(0.05, (agora - antes) / 1000);
    antes = agora;
    t += dt;
    desenhar(t, dt);
    quadro = visivel && !document.hidden ? requestAnimationFrame(laco) : 0;
  };
  const retoma = () => {
    if (parado || quadro || !visivel || document.hidden) return;
    antes = performance.now();
    quadro = requestAnimationFrame(laco);
  };
  const io = new IntersectionObserver(([x]) => {
    visivel = x.isIntersecting;
    retoma();
  });

  medir();
  ro.observe(caixa);
  if (parado) desenhar(1.8, 0);
  else {
    io.observe(caixa);
    addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", retoma);
    retoma();
  }
  pronto();

  return () => {
    visivel = false;
    cancelAnimationFrame(quadro);
    ro.disconnect();
    io.disconnect();
    removeEventListener("pointermove", move);
    document.removeEventListener("visibilitychange", retoma);
    for (const x of [...geo, ...mat, geoLasca, matLasca, ambiente, pmrem, lascas]) x.dispose();
    r.dispose();
  };
}
