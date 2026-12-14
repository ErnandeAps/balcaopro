import { Building2, CircleDollarSign, LogOut, UsersRound } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { alterarBloqueioEmpresa, createEmpresa, editarEmpresa, excluirEmpresa, salvarCartaoGlobal } from "@/app/admin/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { enderecoEmpresaSchema } from "@/lib/empresa-endereco";
import { podeEditarCartao } from "@/lib/cartao-global";
import { TenantPermissionError, withSuperAdmin } from "@/lib/tenant";

type AdminPageProps = {
  searchParams: Promise<{ criado?: string; salvo?: string; excluido?: string; acesso?: string; editar?: string; erro?: string; cartao?: string }>;
};

const subscriptionLabels: Record<string, string> = {
  TRIAL: "Avaliação",
  ATIVA: "Ativa",
  INADIMPLENTE_AVISO: "Em atraso",
  BLOQUEADA: "Bloqueada",
  CANCELADA: "Cancelada",
};

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!session.user.isSuperAdmin) redirect("/dashboard");

  const dados = await withSuperAdmin(session.user.id, async (tx) => {
      const [empresas, planos, usuarios] = await Promise.all([
        tx.empresa.findMany({
          orderBy: { criadoEm: "desc" },
          include: { plano: { select: { nome: true } } },
        }),
        tx.planoAssinatura.findMany({
          orderBy: { valorMensal: "asc" },
          include: { _count: { select: { empresas: true } } },
        }),
        tx.user.count({ where: { isSuperAdmin: false, ativo: true } }),
      ]);
      const usuario = await tx.user.findUnique({
        where: { id: session.user.id },
        select: { email: true, ativo: true, isSuperAdmin: true },
      });
      const cartao = podeEditarCartao(usuario)
        ? await tx.cartaoGlobal.findUniqueOrThrow({ where: { id: 1 } })
        : null;
      return { empresas, planos, usuarios, cartao };
    }).catch((error: unknown) => {
    if (error instanceof TenantPermissionError) redirect("/login");
    throw error;
  });
  const { criado, salvo, excluido, acesso, editar, erro, cartao } = await searchParams;
  const empresaEdicao = dados.empresas.find((empresa) => empresa.id === editar);
  const enderecoResult = enderecoEmpresaSchema.safeParse(empresaEdicao?.endereco);
  const endereco = enderecoResult.success ? enderecoResult.data : null;

  const statusTotals = dados.empresas.reduce<Record<string, number>>((totals, empresa) => {
    totals[empresa.statusAssinatura] = (totals[empresa.statusAssinatura] ?? 0) + 1;
    return totals;
  }, {});

  return (
    <main className="min-h-screen bg-[#f5f7fa]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 font-bold text-white">
              BP
            </span>
            <div>
              <p className="font-semibold text-slate-950">BalcãoPro</p>
              <p className="text-xs text-slate-500">Painel de revenda</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-600 sm:block">
              {session.user.name || session.user.email}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button className="secondary-button" type="submit">
                <LogOut size={15} /> Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-5 py-8 md:px-8">
        <div className="mb-7">
          <p className="text-sm font-medium text-emerald-700">Administração</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
            Gestão da revenda
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Empresas clientes, planos e situação das assinaturas.
          </p>
        </div>

        {criado && (
          <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
            Empresa e acesso do administrador criados com sucesso.
          </p>
        )}
        {(salvo || excluido) && (
          <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
            {salvo ? "Empresa atualizada com sucesso." : "Empresa excluída e vínculos de acesso removidos. Os usuários foram preservados."}
          </p>
        )}
        {acesso && (
          <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
            {acesso === "bloqueado" ? "Acesso da empresa bloqueado." : "Bloqueio manual removido. Restrições da assinatura continuam em vigor."}
          </p>
        )}
        {erro && (
          <p className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
            {erro === "email_existente"
              ? "Este e-mail já pertence a um usuário."
              : erro === "plano_invalido"
                ? "Selecione um plano ativo."
                : erro === "duplicado"
                  ? "CNPJ ou e-mail já cadastrado."
                  : erro === "em_uso"
                    ? "A empresa possui dados operacionais ou mensalidades e não pode ser excluída."
                    : erro === "nao_encontrada"
                      ? "Empresa não encontrada."
                      : erro === "bloqueio_desatualizado"
                        ? "A empresa não foi encontrada ou o bloqueio já foi alterado. Atualize a página."
                : "Confira os dados informados e tente novamente."}
          </p>
        )}
        {cartao && (
          <p className={`mb-5 rounded-xl px-4 py-3 text-sm ${cartao === "salvo" ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-rose-200 bg-rose-50 text-rose-800"}`} role={cartao === "salvo" ? "status" : "alert"}>
            {cartao === "salvo" ? "Cartão atualizado para todas as empresas." : cartao === "negado" ? "Você não tem permissão para alterar o cartão." : "Confira os campos e informe um destino interno ou uma URL HTTP(S) válida."}
          </p>
        )}

        {dados.cartao && (
          <section id="cartao-global" className="mb-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Cartão do painel</h2>
            <p className="mt-1 text-xs text-slate-500">Exibido para todas as empresas. Somente admin@bp.com pode alterá-lo.</p>
            <form action={salvarCartaoGlobal} className="mt-4 grid gap-3 md:grid-cols-2">
              <label className="form-label">Título
                <input className="form-input" name="titulo" defaultValue={dados.cartao.titulo} maxLength={80} required />
              </label>
              <label className="form-label">Descrição
                <input className="form-input" name="descricao" defaultValue={dados.cartao.descricao} maxLength={200} required />
              </label>
              <label className="form-label">Texto do link
                <input className="form-input" name="textoLink" defaultValue={dados.cartao.textoLink} maxLength={60} required />
              </label>
              <label className="form-label">Destino do link
                <input className="form-input" name="destino" defaultValue={dados.cartao.destino} maxLength={500} required />
              </label>
              <button className="primary-button md:col-span-2 md:justify-self-start" type="submit">Salvar cartão</button>
            </form>
          </section>
        )}

        <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Empresas cadastradas", value: dados.empresas.length, icon: Building2, color: "bg-sky-50 text-sky-700" },
            { label: "Acessos de clientes", value: dados.usuarios, icon: UsersRound, color: "bg-violet-50 text-violet-700" },
            { label: "Assinaturas ativas", value: statusTotals.ATIVA ?? 0, icon: CircleDollarSign, color: "bg-emerald-50 text-emerald-700" },
            { label: "Em aviso/bloqueadas", value: (statusTotals.INADIMPLENTE_AVISO ?? 0) + (statusTotals.BLOQUEADA ?? 0), icon: Building2, color: "bg-amber-50 text-amber-700" },
          ].map(({ label, value, icon: Icon, color }) => (
            <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm" key={label}>
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">{label}</p>
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${color}`}>
                  <Icon size={18} />
                </span>
              </div>
              <p className="mt-3 text-2xl font-semibold text-slate-950">{value}</p>
            </article>
          ))}
        </section>

        <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">Empresas clientes</h2>
              <p className="mt-1 text-xs text-slate-500">
                Cada novo cadastro cria também o usuário administrador da empresa.
              </p>
            </div>
            {dados.empresas.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                Nenhuma empresa cadastrada.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-slate-50/80 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Empresa</th>
                      <th className="px-5 py-3 font-medium">Plano</th>
                      <th className="px-5 py-3 font-medium">Segmento</th>
                      <th className="px-5 py-3 font-medium">Assinatura</th>
                      <th className="px-5 py-3 font-medium">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dados.empresas.map((empresa) => (
                      <tr className="hover:bg-slate-50/70" key={empresa.id}>
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-slate-800">{empresa.nomeFantasia}</p>
                          <p className="mt-1 text-xs text-slate-500">{empresa.cnpj}</p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{empresa.plano.nome}</td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {empresa.segmento === "AUTO_PECAS_OFICINA"
                            ? "Autopeças/oficina"
                            : empresa.segmento === "MISTO"
                              ? "Misto"
                              : "Assistência"}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                            {subscriptionLabels[empresa.statusAssinatura]}
                          </span>
                          {empresa.acessoBloqueado && <p className="mt-2 text-xs font-medium text-rose-700">Acesso bloqueado manualmente</p>}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <Link className="text-sm font-medium text-emerald-700 hover:underline" href={`/admin?editar=${empresa.id}#formulario-empresa`}>Editar</Link>
                            <form action={alterarBloqueioEmpresa}>
                              <input type="hidden" name="id" value={empresa.id} />
                              <input type="hidden" name="acao" value={empresa.acessoBloqueado ? "desbloquear" : "bloquear"} />
                              <button className="text-sm font-medium text-amber-700 hover:underline" type="submit">
                                {empresa.acessoBloqueado ? "Desbloquear" : "Bloquear"}
                              </button>
                            </form>
                            <ConfirmDelete
                              action={excluirEmpresa}
                              id={empresa.id}
                              message="Excluir esta empresa? Os vínculos de acesso serão removidos, mas os usuários serão preservados. Empresas com dados operacionais ou mensalidades não podem ser excluídas."
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section id="formulario-empresa" className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">{empresaEdicao ? "Editar empresa" : "Cadastrar empresa"}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {empresaEdicao ? "Alterar o e-mail de contato não modifica o e-mail de acesso dos usuários." : "O acesso inicial será criado como administrador da empresa."}
            </p>
            <form key={empresaEdicao?.id ?? "nova"} action={empresaEdicao ? editarEmpresa : createEmpresa} className="mt-5 grid gap-3">
              {empresaEdicao && <input type="hidden" name="id" value={empresaEdicao.id} />}
              <label className="form-label">
                Razão social
                <input className="form-input" defaultValue={empresaEdicao?.razaoSocial} maxLength={160} name="razaoSocial" required />
              </label>
              <label className="form-label">
                Nome fantasia
                <input className="form-input" defaultValue={empresaEdicao?.nomeFantasia} maxLength={120} name="nomeFantasia" required />
              </label>
              <label className="form-label">
                CNPJ
                <input className="form-input" defaultValue={empresaEdicao?.cnpj} inputMode="numeric" maxLength={18} name="cnpj" placeholder="00.000.000/0000-00" required />
              </label>
              <label className="form-label">
                Inscrição estadual (opcional)
                <input className="form-input" defaultValue={empresaEdicao?.inscricaoEstadual ?? ""} maxLength={30} name="inscricaoEstadual" />
              </label>
              <label className="form-label">
                Inscrição municipal (opcional)
                <input className="form-input" defaultValue={empresaEdicao?.inscricaoMunicipal ?? ""} maxLength={30} name="inscricaoMunicipal" />
              </label>
              <label className="form-label">
                WhatsApp (opcional)
                <input className="form-input" defaultValue={empresaEdicao?.whatsapp ?? ""} maxLength={30} name="whatsapp" type="tel" />
              </label>
              <label className="form-label">
                Endereço (opcional)
                <input className="form-input" defaultValue={endereco?.logradouro ?? ""} maxLength={500} name="logradouro" />
              </label>
              <label className="form-label">
                Número (opcional)
                <input className="form-input" defaultValue={endereco?.numero ?? ""} maxLength={500} name="numero" />
              </label>
              <label className="form-label">
                Complemento (opcional)
                <input className="form-input" defaultValue={endereco?.complemento ?? ""} maxLength={500} name="complemento" />
              </label>
              <label className="form-label">
                Bairro (opcional)
                <input className="form-input" defaultValue={endereco?.bairro ?? ""} maxLength={500} name="bairro" />
              </label>
              <label className="form-label">
                Cidade (opcional)
                <input className="form-input" defaultValue={endereco?.cidade ?? ""} maxLength={500} name="cidade" />
              </label>
              <label className="form-label">
                UF (opcional)
                <input className="form-input" defaultValue={endereco?.uf ?? ""} maxLength={2} name="uf" />
              </label>
              <label className="form-label">
                CEP (opcional)
                <input className="form-input" defaultValue={endereco?.cep ?? ""} maxLength={30} name="cep" />
              </label>
              <label className="form-label">
                Segmento
                <select className="form-input" defaultValue={empresaEdicao?.segmento} name="segmento" required>
                  <option value="ASSISTENCIA_TECNICA">Assistência técnica</option>
                  <option value="AUTO_PECAS_OFICINA">Autopeças / oficina</option>
                  <option value="MISTO">Misto</option>
                </select>
              </label>
              <label className="form-label">
                Plano
                <select className="form-input" defaultValue={empresaEdicao?.planoId ?? ""} name="planoId" required>
                  <option value="">Selecione</option>
                  {dados.planos.filter((plano) => plano.ativo || plano.id === empresaEdicao?.planoId).map((plano) => (
                    <option key={plano.id} value={plano.id}>
                      {plano.nome}{plano.ativo ? "" : " (inativo)"} · {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(plano.valorMensal))}/mês
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-label">
                Dia de vencimento
                <input className="form-input" defaultValue={empresaEdicao?.diaVencimento ?? 5} max={28} min={1} name="diaVencimento" required type="number" />
              </label>
              {empresaEdicao ? (
                <>
                  <label className="form-label">
                    E-mail de contato (opcional)
                    <input className="form-input" defaultValue={empresaEdicao.email ?? ""} name="email" type="email" />
                  </label>
                  <label className="form-label">
                    Telefone (opcional)
                    <input className="form-input" defaultValue={empresaEdicao.telefone ?? ""} maxLength={30} name="telefone" type="tel" />
                  </label>
                  <button className="primary-button mt-2 w-full" type="submit">Salvar alterações</button>
                  <Link className="text-center text-sm text-slate-600 hover:underline" href="/admin#formulario-empresa">Cancelar edição</Link>
                </>
              ) : (
                <>
                  <div className="my-1 border-t border-slate-100" />
                  <label className="form-label">
                    Nome do administrador
                    <input className="form-input" maxLength={120} name="responsavel" required />
                  </label>
                  <label className="form-label">
                    E-mail de acesso
                    <input className="form-input" name="email" required type="email" />
                  </label>
                  <label className="form-label">
                    Senha inicial (mín. 12 caracteres)
                    <input className="form-input" minLength={12} name="senha" required type="password" />
                  </label>
                  <label className="form-label">
                    Telefone (opcional)
                    <input className="form-input" maxLength={30} name="telefone" type="tel" />
                  </label>
                  <button className="primary-button mt-2 w-full" type="submit">
                    <Building2 size={16} /> Criar empresa e acesso
                  </button>
                </>
              )}
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
