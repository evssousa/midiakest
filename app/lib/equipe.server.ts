// Contas dos funcionários e o registro do que cada um fez. A sessão e a checagem de acesso ficam em auth.server.ts.
import { createHash, randomBytes } from "node:crypto";
import { acessosDe, FUNCAO_IDS, lerLista, TODOS, type Acesso, type Funcao } from "./acessos.ts";
import { abrirSessao, clientIp, contaPrincipal, hashPassword, loginBlocked, registerFail, verifyPassword, type Quem } from "./auth.server.ts";
import { iso, linhas, muda } from "./db.server.ts";
import { tem2e } from "./duasetapas.server.ts";
import { erroConta } from "./pedidos.ts";

export interface Dados {
  nome: string;
  email: string;
  funcoes: Funcao[];
  extras: Acesso[];
}
export interface Funcionario extends Dados {
  id: number;
  /** false: ainda não abriu o convite. */
  pronto: boolean;
  ativo: boolean;
  /** Confirmação em duas etapas ligada. */
  duasEtapas: boolean;
  entrouEm: string | null;
}

export async function listarEquipe(): Promise<Funcionario[]> {
  const l = await linhas("SELECT * FROM funcionarios ORDER BY ativo DESC, nome, id");
  return l.map((f) => ({
    id: f.id, nome: f.nome, email: f.email, pronto: Boolean(f.senha_hash), ativo: Boolean(f.ativo), duasEtapas: Boolean(f.duas_etapas), entrouEm: f.entrou_em && iso(f.entrou_em),
    funcoes: lerLista(FUNCAO_IDS, f.funcoes.split(",")), extras: lerLista(TODOS, f.extras.split(",")),
  }));
}

async function erroDados(d: Dados): Promise<string | null> {
  const erro = erroConta({ nome: d.nome, email: d.email });
  if (erro) return erro === "Escreva o seu nome." ? "Escreva o nome da pessoa." : erro;
  if (d.email === (await contaPrincipal()).email) return "Este é o e-mail da conta principal. Use outro.";
  if (!acessosDe(d.funcoes, d.extras).length) return "Escolha pelo menos uma função ou um acesso.";
  return null;
}
// O que já vem na função não fica gravado como avulso: tirar a função tira o acesso.
const avulsos = (d: Dados) => d.extras.filter((a) => !acessosDe(d.funcoes, []).includes(a)).join(",");
const repetido = (e: { code?: string }) => {
  if (e.code === "ER_DUP_ENTRY") return null;
  throw e;
};
const JA_TEM = "Já existe alguém da equipe com este e-mail.";

export async function criarFuncionario(d: Dados): Promise<{ id: number } | { erro: string }> {
  const erro = await erroDados(d);
  if (erro) return { erro };
  const r = await muda("INSERT INTO funcionarios (nome, email, funcoes, extras, criado_em) VALUES (?,?,?,?,UTC_TIMESTAMP())", [d.nome, d.email, d.funcoes.join(","), avulsos(d)]).catch(repetido);
  return r ? { id: r.insertId } : { erro: JA_TEM };
}
/** Vale no próximo clique da pessoa: os acessos são lidos do banco a cada página. */
export async function salvarFuncionario(id: number, d: Dados): Promise<string | null> {
  const erro = await erroDados(d);
  if (erro) return erro;
  return (await muda("UPDATE funcionarios SET nome = ?, email = ?, funcoes = ?, extras = ? WHERE id = ?", [d.nome, d.email, d.funcoes.join(","), avulsos(d), id]).catch(repetido)) ? null : JA_TEM;
}
/** Bloquear encerra os acessos abertos e cancela o convite pendente. */
export async function bloquear(id: number, bloqueia: boolean) {
  await muda("UPDATE funcionarios SET ativo = ?, versao = versao + 1 WHERE id = ?", [bloqueia ? 0 : 1, id]);
  if (bloqueia) await muda("DELETE FROM funcionario_links WHERE funcionario_id = ?", [id]);
}
/** O que estava com a pessoa volta a ser de quem tiver a função. */
export async function apagarFuncionario(id: number) {
  await muda("UPDATE briefings SET responsavel = NULL WHERE responsavel = ?", [id]);
  await muda("UPDATE chamados SET responsavel = NULL WHERE responsavel = ?", [id]);
  await muda("DELETE FROM funcionarios WHERE id = ?", [id]);
}

/** Quem pode receber um pedido ou chamado. 0 é a conta principal. */
export interface Colega {
  id: number;
  nome: string;
  acessos: Acesso[];
}
export async function colegas(): Promise<Colega[]> {
  const l = await linhas("SELECT id, nome, funcoes, extras FROM funcionarios WHERE ativo = 1 ORDER BY nome, id");
  return [{ id: 0, nome: "Conta principal", acessos: TODOS }, ...l.map((f) => ({ id: f.id as number, nome: f.nome as string, acessos: acessosDe(lerLista(FUNCAO_IDS, f.funcoes.split(",")), lerLista(TODOS, f.extras.split(","))) }))];
}

// ───────────── Senha ─────────────

const hashDe = (t: string) => createHash("sha256").update(t).digest("hex");
/** Caminho para criar a senha (convite ou senha nova). Vale 3 dias, uma vez; o anterior deixa de valer. */
export async function linkEquipe(id: number) {
  const t = randomBytes(24).toString("base64url");
  await muda("REPLACE INTO funcionario_links (funcionario_id, hash, expira_em) VALUES (?,?,UTC_TIMESTAMP() + INTERVAL 3 DAY)", [id, hashDe(t)]);
  return `/admin/convite/${t}`;
}
export async function lerLinkEquipe(token: string): Promise<{ id: number; nome: string; email: string } | null> {
  const [f] = await linhas("SELECT f.id, f.nome, f.email FROM funcionario_links l JOIN funcionarios f ON f.id = l.funcionario_id WHERE l.hash = ? AND l.expira_em > UTC_TIMESTAMP() AND f.ativo = 1", [hashDe(token)]);
  return f ? { id: f.id, nome: f.nome, email: f.email } : null;
}
async function gravarSenha(id: number, senha: string, comCodigo = false) {
  await muda("UPDATE funcionarios SET senha_hash = ?, versao = versao + 1, entrou_em = UTC_TIMESTAMP() WHERE id = ?", [await hashPassword(senha), id]);
  await muda("DELETE FROM funcionario_links WHERE funcionario_id = ?", [id]);
  const [f] = await linhas("SELECT versao FROM funcionarios WHERE id = ?", [id]);
  // O link de senha nova não dispensa a segunda etapa de quem já ligou.
  return abrirSessao({ f: id, v: f.versao, ...(comCodigo && (await tem2e(id)) ? { espera: Date.now() + 10 * 60_000 } : {}) });
}
export async function usarLinkEquipe(token: string, senha: string): Promise<string | null> {
  const f = await lerLinkEquipe(token);
  // Quem apaga o link é quem pode usá-lo: dois envios ao mesmo tempo não passam juntos.
  if (!f || !(await muda("DELETE FROM funcionario_links WHERE hash = ?", [hashDe(token)])).affectedRows) return null;
  return gravarSenha(f.id, senha, true);
}
export async function trocarSenhaEquipe(request: Request, id: number, atual: string, nova: string): Promise<{ cookie: string } | { erro: string }> {
  const chave = clientIp(request);
  if (loginBlocked(chave)) return { erro: "Muitas tentativas. Espere 15 minutos." };
  const erro = erroConta({ senha: nova });
  if (erro) return { erro };
  const [f] = await linhas("SELECT senha_hash FROM funcionarios WHERE id = ?", [id]);
  if (!f || !(await verifyPassword(atual.slice(0, 200), f.senha_hash))) {
    registerFail(chave);
    return { erro: "A senha atual não confere." };
  }
  return { cookie: await gravarSenha(id, nova) };
}

// ───────────── Registro ─────────────

/** Anota o que foi feito. Uma falha aqui não desfaz nem impede a ação. */
export async function anotar(quem: Quem, texto: string, caminho = "") {
  await muda("INSERT INTO equipe_registros (quem, texto, caminho, criado_em) VALUES (?,?,?,UTC_TIMESTAMP())", [quem.nome || "Conta principal", texto.slice(0, 400), caminho.slice(0, 200)]).catch((e) => console.error("[equipe] registro não gravado:", e.message));
}
export async function registros() {
  const l = await linhas("SELECT * FROM equipe_registros ORDER BY id DESC LIMIT 100");
  return l.map((r) => ({ id: r.id as number, quem: r.quem as string, texto: r.texto as string, caminho: r.caminho as string, criadoEm: iso(r.criado_em) }));
}
export async function limparRegistros() {
  await muda("DELETE FROM equipe_registros WHERE criado_em < UTC_TIMESTAMP() - INTERVAL 1 YEAR");
}
