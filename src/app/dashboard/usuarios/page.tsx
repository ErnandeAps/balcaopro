import { Perfil } from "@prisma/client";
import { dashboardContext } from "@/lib/dashboard";
import { withTenantPageRole } from "@/lib/tenant-page";
import { alterarUsuario, criarUsuario } from "./actions";

type Props = { searchParams: Promise<{ erro?: string; salvo?: string }> };
const perfis: { valor: Perfil; nome: string }[] = [
  { valor: Perfil.ADMIN_EMPRESA, nome: "Administrador da empresa" },
  { valor: Perfil.GERENTE, nome: "Gerente" },
  { valor: Perfil.TECNICO_MECANICO, nome: "Técnico / mecânico" },
  { valor: Perfil.ATENDENTE_BALCAO, nome: "Atendimento" },
  { valor: Perfil.FINANCEIRO, nome: "Financeiro" },
];
const erros: Record<string, string> = {
  dados_invalidos: "Confira o nome, o e-mail e o perfil.",
  usuario_indisponivel: "A conta não está disponível para receber acesso à empresa.",
  ja_vinculado: "Esta conta já está vinculada à empresa. Altere o acesso na lista.",
  email_nao_enviado: "Não foi possível enviar o convite. Confira a configuração de e-mail e tente novamente.",
  limite: "O limite de usuários ativos do plano foi atingido.",
  proprio_acesso: "Você não pode desativar nem remover seu próprio perfil de administrador.",
  nao_encontrado: "Vínculo de usuário não encontrado.",
};

function OpcoesPerfil() {
  return <>{perfis.map(({ valor, nome }) => <option key={valor} value={valor}>{nome}</option>)}</>;
}

export default async function UsuariosPage({ searchParams }: Props) {
  const { usuarioId, empresaId } = await dashboardContext();
  const { erro, salvo } = await searchParams;
  const usuarios = await withTenantPageRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA], (tx) =>
    tx.usuarioEmpresa.findMany({
      where: { empresaId },
      select: { id: true, usuarioId: true, ativo: true, perfil: true, usuario: { select: { name: true, email: true, ativo: true } } },
      orderBy: { usuario: { name: "asc" } },
    }));

  return <div>
    <h1 className="text-2xl font-semibold">Usuários</h1>
    <p className="mt-2 text-sm text-slate-500">Gerencie os acessos à empresa ativa. Novos acessos são concedidos somente após o destinatário aceitar o convite enviado ao e-mail.</p>
    {salvo && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">Convite enviado. O acesso será ativado após a confirmação pelo destinatário.</p>}
    {erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">{erros[erro] ?? "Não foi possível concluir a operação."}</p>}
    <section className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 font-semibold">Acessos da empresa</h2>
      <table className="w-full min-w-[700px] text-left text-sm">
        <thead className="bg-slate-50"><tr>{["Usuário", "Perfil", "Acesso", "Ação"].map((item) => <th className="p-3" key={item}>{item}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{usuarios.map((vinculo) => <tr key={vinculo.id}>
          <td className="p-3">{vinculo.usuario.name || "Sem nome"}<p className="text-xs text-slate-500">{vinculo.usuario.email}</p></td>
          <td className="p-3" colSpan={3}>
            <form action={alterarUsuario} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="id" value={vinculo.id} />
              <label className="sr-only" htmlFor={`perfil-${vinculo.id}`}>Perfil</label>
              <select id={`perfil-${vinculo.id}`} className="form-input max-w-56" name="perfil" defaultValue={vinculo.perfil} disabled={vinculo.usuarioId === usuarioId}><OpcoesPerfil /></select>
              <label className="sr-only" htmlFor={`ativo-${vinculo.id}`}>Acesso</label>
              <select id={`ativo-${vinculo.id}`} className="form-input max-w-36" name="ativo" defaultValue={String(vinculo.ativo)} disabled={vinculo.usuarioId === usuarioId}>
                <option value="true">Ativo</option><option value="false">Inativo</option>
              </select>
              {!vinculo.usuario.ativo && <span className="text-xs text-rose-700">Conta inativa no sistema</span>}
              {vinculo.usuarioId === usuarioId ? <span className="text-xs text-slate-500">Seu acesso</span> : <button className="secondary-button" type="submit">Salvar</button>}
            </form>
          </td>
        </tr>)}</tbody>
      </table>
    </section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Convidar usuário</h2>
      <p className="mt-2 text-sm text-slate-500">O destinatário comprovará a posse do e-mail e definirá sua própria senha, caso ainda não tenha uma conta.</p>
      <form action={criarUsuario} className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <label className="form-label">Nome<input className="form-input" name="nome" minLength={2} maxLength={120} required /></label>
        <label className="form-label">E-mail<input className="form-input" name="email" type="email" maxLength={254} required /></label>
        <label className="form-label">Perfil<select className="form-input" name="perfil" defaultValue={Perfil.ATENDENTE_BALCAO}><OpcoesPerfil /></select></label>
        <div className="md:col-span-2 xl:col-span-3"><button className="primary-button" type="submit">Enviar convite</button></div>
      </form>
    </section>
  </div>;
}
