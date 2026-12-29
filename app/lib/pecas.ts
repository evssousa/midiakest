// O que já está pronto na Base Kest (biblioteca privada) para cada pedido, e as versões que os sites usam.
// base-kest.json é escrito de lá, com `npm run publicar-lista`: só códigos e versões. Não editar à mão.
import type { Respostas } from "./briefing.ts";
import { RECURSOS } from "./recursos.ts";
import lista from "./base-kest.json" with { type: "json" };

const LAYOUTS: Record<string, string> = lista.layouts;
const SISTEMAS: Record<string, string> = lista.sistemas;

/** Os modelos prontos de um tipo de site. */
const modelosDe = (tipo: string) => Object.keys(LAYOUTS).filter((l) => l.startsWith(`${tipo}-`));

/** Cada modelo de sistema resolve uma coisa só: a agenda não serve de ponto de partida para um estoque. Aqui, o recurso que chama cada um. */
export const RESOLVE: Record<string, string> = { "sistema-agenda": "agendamento", "sistema-mercado": "mercado", "sistema-crm": "crm", "sistema-escola": "escola", "sistema-restaurante": "restaurante", "sistema-oficina": "oficina", "sistema-pousada": "pousada" };

/** Tira e-mail e telefone digitados no meio do texto e impede que o texto "feche" o bloco do cliente. */
export const limpa = (s: string) =>
  s
    .replace(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}/g, "[e-mail retirado]")
    .replace(/(?:\+?55[\s.-]?)?\(?\b\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, "[telefone retirado]")
    .replace(/<(\/?)\s*dados_do_cliente/gi, "($1dados_do_cliente");

/** Nome da pasta do projeto: só letras sem acento, números e hífen. */
export const pastaDoProjeto = (empresa: string) =>
  limpa(empresa)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "") || "site-do-cliente";

/** O que o cliente pediu, separado entre pronto, a fazer e trabalho da agência. `pedido`: o arquivo que o `novo-site` lê, sem contato nem orçamento. */
export function pecasDoPedido(r: Respostas, numero = "") {
  const tipo = String(r.tipo ?? "");
  const pedidos = Array.isArray(r.recursos) ? r.recursos : [];
  // Briefings antigos guardam o texto no lugar do código.
  const recursos = RECURSOS.filter((x) => pedidos.includes(x.v) || pedidos.includes(x.l));
  const sistemas = recursos.filter((x) => x.g !== "Ajuda com o material");
  const modelos = modelosDe(tipo).filter((m) => tipo !== "sistema" || r.modelo === m || recursos.some((x) => x.v === RESOLVE[m]));
  // Visual exclusivo: a mesma base e os mesmos sistemas, sem as páginas de nenhum modelo.
  const exclusivo = r.visual === "exclusivo";
  // O modelo que o cliente escolheu. Sem escolha, o comando usa o principal do tipo.
  const escolhido = !exclusivo && modelos.includes(String(r.modelo)) ? String(r.modelo) : "";
  // Em sistema, o principal não serve para tudo: sem escolha, vai o que resolve o que ele pediu.
  const partida = escolhido || (!exclusivo && tipo === "sistema" ? (modelos[0] ?? "") : "");
  const nomes = (l: typeof recursos) => l.map((x) => x.l);
  return {
    // O código do layout começa pelo tipo do site: "landing-prato".
    layout: modelos.length > 0,
    modelos,
    exclusivo,
    escolhido,
    prontos: nomes(sistemas.filter((x) => Object.hasOwn(SISTEMAS, x.v))),
    faltam: nomes(sistemas.filter((x) => !Object.hasOwn(SISTEMAS, x.v))),
    trabalho: nomes(recursos.filter((x) => x.g === "Ajuda com o material")),
    pedido: { ...(numero && { pedido: numero }), nome: limpa(String(r.empresa ?? "")).replace(/\s+/g, " ").trim() || "Site do cliente", tipo, recursos: recursos.map((x) => x.v), ...(exclusivo && modelos.length > 0 && { layout: "em-branco" }), ...(partida && { layout: partida }) },
  };
}
export type PecasDoPedido = ReturnType<typeof pecasDoPedido>;

const PECA = /^([a-z][a-z-]{0,29})@(\d{1,4}\.\d{1,4}\.\d{1,4})(\*?)$/;
/** O texto que o site manda ao painel: "base@0.3.0,mapa@1.0.0,agendamento@1.2.0*". O "*" é sistema só daquele cliente. */
export const pecasValidas = (t: string) => t.length <= 1000 && t.split(",").every((p) => PECA.test(p));
const maisAntiga = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] < y[i];
};
/** As peças de um site. `nova`: a versão atual, quando a do site ficou para trás. Vazio: o site não veio da Base Kest ou ainda não informou. */
export const versoesDoSite = (t: string) =>
  (pecasValidas(t) ? t.split(",") : []).map((p) => {
    const [, codigo, versao, proprio] = PECA.exec(p)!;
    const atual = codigo === "base" ? lista.base : Object.hasOwn(SISTEMAS, codigo) ? SISTEMAS[codigo] : "";
    return { nome: codigo === "base" ? "Base" : (RECURSOS.find((x) => x.v === codigo)?.l ?? codigo), versao, proprio: Boolean(proprio), nova: !proprio && atual && maisAntiga(versao, atual) ? atual : "" };
  });
