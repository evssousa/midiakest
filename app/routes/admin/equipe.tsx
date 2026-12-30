// Funcionários da agência: funções, acessos avulsos, convites e o registro do que cada um fez. Só administradores.
import { useState } from "react";
import { data as resposta, Form, Link, useNavigation } from "react-router";
import type { Route } from "./+types/equipe";
import { Copiar } from "~/components/Contratacao";
import { Criar } from "~/components/Abas";
import { pedeAntes } from "~/components/Pergunta";
import { Aviso, Campo } from "~/components/Painel";
import { ACESSOS, acessosDe, FUNCAO_IDS, FUNCOES, lerLista, TODOS, type Acesso, type Funcao } from "~/lib/acessos";
import { exigirAdmin } from "~/lib/auth.server";
import { dataHora } from "~/lib/datas";
import { apagarConfig, gravarConfig, lerConfig } from "~/lib/db.server";
import { desligar2e, EXIGIR, tem2e } from "~/lib/duasetapas.server";
import { anotar, apagarFuncionario, bloquear, criarFuncionario, linkEquipe, listarEquipe, registros, salvarFuncionario, type Funcionario } from "~/lib/equipe.server";
import { absoluteUrl } from "~/lib/site";

export async function loader({ request }: Route.LoaderArgs) {
  const eu = await exigirAdmin(request);
  const [equipe, feitos, exige, minha] = await Promise.all([listarEquipe(), registros(), lerConfig(EXIGIR), tem2e(eu.id)]);
  return { equipe, feitos, eu: eu.id, exige: Boolean(exige), minha };
}

const resumoAcessos = (funcoes: Funcao[], extras: Acesso[]) => [...funcoes.map((f) => FUNCOES[f].l), ...extras.map((a) => ACESSOS[a].l)].join(", ");

export async function action({ request }: Route.ActionArgs) {
  const eu = await exigirAdmin(request);
  const f = await request.formData();
  const acao = String(f.get("acao"));
  const id = Number(f.get("id")) || 0;
  const s = (k: string, max: number) => String(f.get(k) ?? "").trim().replace(/\s+/g, " ").slice(0, max);
  const bom = (ok: string, link = "", alvo = id) => resposta({ id: alvo, ok, erro: "", link });
  const ruim = (erro: string) => resposta({ id, ok: "", erro, link: "" }, { status: 400 });
  const dados = { nome: s("nome", 120), email: s("email", 190).toLowerCase(), funcoes: lerLista(FUNCAO_IDS, f.getAll("funcoes").map(String)), extras: lerLista(TODOS, f.getAll("extras").map(String)) };

  if (acao === "exigir" || acao === "nao-exigir") {
    const liga = acao === "exigir";
    // Quem liga a regra precisa já estar protegido: ninguém se tranca do lado de fora sem querer.
    if (liga && !(await tem2e(eu.id))) return resposta({ id: -1, ok: "", link: "", erro: "Ligue primeiro a sua, em Conta." }, { status: 400 });
    await (liga ? gravarConfig(EXIGIR, true) : apagarConfig(EXIGIR));
    await anotar(eu, liga ? "Passou a exigir a confirmação em duas etapas de toda a equipe" : "Deixou de exigir a confirmação em duas etapas", "/admin/equipe");
    return bom(liga ? "Agora é obrigatória" : "Voltou a ser opcional", "", -1);
  }
  if (acao === "criar") {
    const r = await criarFuncionario(dados);
    if ("erro" in r) return ruim(r.erro);
    await anotar(eu, `Adicionou ${dados.nome} à equipe: ${resumoAcessos(dados.funcoes, dados.extras)}`, "/admin/equipe");
    return bom(`${dados.nome} está na equipe. Envie o convite abaixo.`, absoluteUrl(await linkEquipe(r.id)), r.id);
  }
  const p = (await listarEquipe()).find((x) => x.id === id);
  if (!p) throw resposta(null, { status: 404 });
  // Ninguém se tranca do lado de fora nem muda os próprios acessos.
  if (p.id === eu.id) return ruim("Outro administrador precisa mudar o seu acesso.");
  switch (acao) {
    case "salvar": {
      const erro = await salvarFuncionario(id, dados);
      if (erro) return ruim(erro);
      await anotar(eu, `Mudou o cadastro de ${dados.nome}: ${resumoAcessos(dados.funcoes, dados.extras)}`, "/admin/equipe");
      return bom("Salvo. Já está valendo.");
    }
    case "link":
      if (!p.ativo) return ruim("Desbloqueie o acesso antes de gerar o link.");
      await anotar(eu, `Gerou um link de acesso para ${p.nome}`, "/admin/equipe");
      return bom("Link criado. Os anteriores não valem mais.", absoluteUrl(await linkEquipe(id)));
    case "2e":
      await desligar2e(id);
      await anotar(eu, `Desligou a confirmação em duas etapas de ${p.nome}`, "/admin/equipe");
      return bom("Desligada. A pessoa entra só com a senha e pode ligar de novo em Conta.");
    case "bloquear":
    case "desbloquear":
      await bloquear(id, acao === "bloquear");
      await anotar(eu, `${acao === "bloquear" ? "Bloqueou" : "Desbloqueou"} o acesso de ${p.nome}`, "/admin/equipe");
      return bom(acao === "bloquear" ? "Acesso bloqueado" : "Acesso liberado");
    case "apagar":
      await apagarFuncionario(id);
      await anotar(eu, `Apagou ${p.nome} da equipe`, "/admin/equipe");
      return bom("");
  }
  throw resposta(null, { status: 400 });
}

const MENOR = "py-2 font-semibold underline underline-offset-4";
const CAIXA = "mt-1 h-5 w-5 shrink-0 accent-verde-escuro";

/** Funções e, para casos especiais, acessos avulsos. O que a função já inclui aparece marcado e travado. */
function Acessos({ p }: { p?: Funcionario }) {
  const [funcoes, setFuncoes] = useState<Funcao[]>(p?.funcoes ?? []);
  const inclusos = acessosDe(funcoes, []);
  return (
    <>
      <fieldset className="sm:col-span-2">
        <legend className="mb-3 font-semibold">Funções</legend>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {FUNCAO_IDS.map((f) => (
            <label key={f} className="flex gap-3">
              <input type="checkbox" name="funcoes" value={f} className={CAIXA} checked={funcoes.includes(f)} onChange={(e) => setFuncoes(e.target.checked ? [...funcoes, f] : funcoes.filter((x) => x !== f))} />
              <span>
                <span className="block font-medium">{FUNCOES[f].l}</span>
                <span className="block text-[0.95rem] text-cinza">{FUNCOES[f].d}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <details className="sm:col-span-2" open={Boolean(p?.extras.length) || undefined}>
        <summary className={MENOR}>Acessos específicos</summary>
        <p className="mt-2 max-w-[46rem] text-cinza">Some acessos às funções, ou monte um conjunto só com eles. Os travados já vêm com a função marcada.</p>
        <div className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {TODOS.map((a) => {
            const vem = inclusos.includes(a);
            return (
              <label key={`${a}${vem}`} className="flex gap-3">
                <input type="checkbox" name="extras" value={a} className={CAIXA} defaultChecked={vem || p?.extras.includes(a)} disabled={vem} />
                <span>
                  <span className="block font-medium">{ACESSOS[a].l}</span>
                  <span className="block text-[0.95rem] text-cinza">{ACESSOS[a].d}</span>
                </span>
              </label>
            );
          })}
        </div>
      </details>
    </>
  );
}

export default function Equipe({ loaderData, actionData }: Route.ComponentProps) {
  const { equipe, feitos, eu, exige, minha } = loaderData;
  const ocupado = useNavigation().state !== "idle";
  const retorno = (id: number) =>
    actionData?.id === id && !ocupado ? (
      <div className="grid gap-4">
        <Aviso erro={actionData.erro} ok={actionData.ok} />
        {actionData.link && (
          <div className="max-w-[46rem] border-2 border-preto p-5">
            <p className="mb-4">Envie só para a pessoa. Com ele, ela cria a própria senha. Vale 3 dias e funciona uma vez.</p>
            <Copiar rotulo="Link de acesso" texto={actionData.link} botao="Copiar link" />
          </div>
        )}
      </div>
    ) : null;
  return (
    <>
      <h1 className="t2">Equipe</h1>
      <p className="lide mt-4 max-w-[46rem] text-cinza">Cada pessoa entra com o próprio e-mail e vê só o que a função dela permite.</p>

      <ul className="mt-10 border-t-2 border-preto">
        <li className="border-b border-linha py-5">
          <p className="text-lg font-semibold">Conta principal</p>
          <p className="text-cinza">Acesso a tudo. Não pode ser bloqueada nem apagada por aqui.</p>
        </li>
        {equipe.map((p) => (
          <li key={p.id} className="grid gap-3 border-b border-linha py-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <p className="text-lg font-semibold break-words">{p.nome}</p>
              {!p.ativo ? <span className="bg-erro px-2.5 leading-7 font-semibold text-white">Bloqueado</span> : !p.pronto && <span className="bg-menta px-2.5 leading-7 font-semibold">Ainda não criou a senha</span>}
            </div>
            <p className="break-words text-cinza">
              <span className="break-all">{p.email}</span>
              {p.entrouEm && `. Último acesso em ${dataHora(p.entrouEm)}`}
            </p>
            <p>{resumoAcessos(p.funcoes, p.extras)}</p>
            <p className="text-[0.95rem] text-cinza">Confirmação em duas etapas {p.duasEtapas ? "ligada" : "desligada"}</p>
            {retorno(p.id)}
            {p.id === eu ? (
              <p className="text-cinza">Este é o seu acesso. Outro administrador pode mudar.</p>
            ) : (
              <details>
                <summary className={MENOR}>Mudar acessos de {p.nome.split(" ")[0]}</summary>
                <Form key={JSON.stringify(p)} method="post" preventScrollReset className="mt-5 grid max-w-[60rem] gap-6 sm:grid-cols-2" noValidate>
                  <input type="hidden" name="id" value={p.id} />
                  <Campo rotulo="Nome" name="nome" defaultValue={p.nome} maxLength={120} autoComplete="off" />
                  <Campo rotulo="E-mail" name="email" type="email" defaultValue={p.email} maxLength={190} autoComplete="off" />
                  <Acessos p={p} />
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pl-1 sm:col-span-2">
                    <button name="acao" value="salvar" className="btn btn-preto" disabled={ocupado}>
                      Salvar acessos
                    </button>
                    {p.ativo && (
                      <button name="acao" value="link" className={MENOR} disabled={ocupado}>
                        {p.pronto ? "Link para nova senha" : "Novo convite"}
                      </button>
                    )}
                    {p.duasEtapas && (
                      <button name="acao" value="2e" className={MENOR} disabled={ocupado} onClick={pedeAntes({ titulo: `Desligar as duas etapas de ${p.nome}?`, texto: "Faça isso só se a própria pessoa pediu porque perdeu o celular.", sim: "Desligar" })}>
                        Desligar duas etapas
                      </button>
                    )}
                    <button name="acao" value={p.ativo ? "bloquear" : "desbloquear"} className={MENOR} disabled={ocupado}>
                      {p.ativo ? "Bloquear" : "Desbloquear"}
                    </button>
                    <button name="acao" value="apagar" className={`${MENOR} text-erro`} disabled={ocupado} onClick={pedeAntes({ titulo: `Apagar ${p.nome} da equipe?`, texto: "O que a pessoa escreveu e fez continua registrado.", sim: "Apagar da equipe" })}>
                      Apagar
                    </button>
                  </div>
                </Form>
              </details>
            )}
          </li>
        ))}
      </ul>

      <section className="mt-14 max-w-[60rem]">
        <Criar key={equipe.length} botao="Adicionar uma pessoa" aberto={equipe.length === 0 || Boolean(actionData?.id === 0 && actionData.erro)}>
        <Form method="post" preventScrollReset className="mt-6 grid gap-6 sm:grid-cols-2" noValidate>
          <Campo rotulo="Nome" name="nome" maxLength={120} autoComplete="off" ajuda="O cliente vê só o primeiro nome nas respostas." />
          <Campo rotulo="E-mail" name="email" type="email" maxLength={190} autoComplete="off" />
          <Acessos />
          <div className="flex flex-wrap items-center gap-5 pl-1 sm:col-span-2">
            <button name="acao" value="criar" className="btn btn-preto" disabled={ocupado}>
              Adicionar e criar convite
            </button>
            {actionData?.erro && retorno(0)}
          </div>
        </Form>
        </Criar>
        {!actionData?.erro && <div className="mt-6">{retorno(0)}</div>}
      </section>

      <Form method="post" preventScrollReset className="mt-16 grid max-w-[60rem] justify-items-start gap-3 border-t-2 border-preto pt-5">
        <h2 className="t3">Confirmação em duas etapas</h2>
        <p className="max-w-[46rem] text-cinza">
          {exige ? "Obrigatória: quem ainda não ligou só abre a tela Conta." : `Opcional: cada pessoa liga a sua em Conta.${minha ? "" : " Para exigir de todos, ligue primeiro a sua."}`}
        </p>
        <button name="acao" value={exige ? "nao-exigir" : "exigir"} className={MENOR} disabled={ocupado}>
          {exige ? "Deixar opcional" : "Exigir de toda a equipe"}
        </button>
        {retorno(-1)}
      </Form>

      <section className="mt-16 max-w-[60rem]">
        <h2 className="t3">O que a equipe fez</h2>
        {feitos.length === 0 ? (
          <p className="mt-3 text-cinza">Nada registrado ainda. Propostas, pagamentos, sites e mudanças de acesso aparecem aqui.</p>
        ) : (
          <ol className="mt-5 grid gap-4 border-l-4 border-verde pl-5">
            {feitos.map((r) => (
              <li key={r.id}>
                <p className="break-words">
                  <strong>{r.quem}:</strong>{" "}
                  {r.caminho && r.caminho !== "/admin/equipe" ? (
                    <Link to={r.caminho} className="underline underline-offset-4">
                      {r.texto}
                    </Link>
                  ) : (
                    r.texto
                  )}
                </p>
                <time dateTime={r.criadoEm} className="text-[0.95rem] text-cinza">
                  {dataHora(r.criadoEm)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
