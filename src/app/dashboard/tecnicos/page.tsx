import { Perfil } from "@prisma/client";
import { redirect } from "next/navigation";
import { dashboardContext } from "@/lib/dashboard";
import { withTenantRole } from "@/lib/tenant";
import { alterarAcessoTecnico, criarTecnico } from "./actions";

type Props = { searchParams: Promise<{ erro?: string; salvo?: string }> };
const erros: Record<string, string> = {
  dados_invalidos: "Confira nome, e-mail e senha. A senha deve ter pelo menos 12 caracteres e no máximo 72 bytes.",
  email_existente: "Este e-mail já pertence a um usuário cadastrado. Informe outro e-mail.",
  limite: "O limite de usuários ativos do plano foi atingido.",
  nao_encontrado: "Técnico não encontrado.",
  usuario_inativo: "A conta do usuário está inativa e não pode ser ativada nesta empresa.",
};

export default async function TecnicosPage({ searchParams }: Props) {
  const { usuarioId, empresaId, segmento } = await dashboardContext();
  if (segmento === "AUTO_PECAS_OFICINA") redirect("/dashboard");
  const params = await searchParams;
  const tecnicos = await withTenantRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA], (tx) =>
    tx.usuarioEmpresa.findMany({ where: { empresaId, perfil: Perfil.TECNICO_MECANICO }, include: { usuario: { select: { name: true, email: true, ativo: true } } }, orderBy: { usuario: { name: "asc" } } }));
  return <div>
    <p className="text-sm font-medium text-emerald-700">Assistência técnica</p><h1 className="mt-1 text-2xl font-semibold">Técnicos</h1>
    <p className="mt-2 text-sm text-slate-500">Técnicos acessam o sistema com e-mail e senha e podem consultar ordens de serviço.</p>
    {params.salvo && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">Operação concluída.</p>}
    {params.erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">{erros[params.erro] ?? "Não foi possível concluir a operação."}</p>}
    <section className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50"><tr>{["Nome", "E-mail", "Acesso", "Ação"].map((x) => <th className="p-3" key={x}>{x}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-100">{tecnicos.map((tecnico) => <tr key={tecnico.id}><td className="p-3">{tecnico.usuario.name}</td><td className="p-3">{tecnico.usuario.email}</td><td className="p-3">{tecnico.ativo && tecnico.usuario.ativo ? "Ativo" : "Inativo"}</td><td className="p-3"><form action={alterarAcessoTecnico}><input type="hidden" name="id" value={tecnico.id} /><input type="hidden" name="acao" value={tecnico.ativo ? "desativar" : "ativar"} /><button className="text-emerald-700 hover:underline">{tecnico.ativo ? "Desativar" : "Ativar"}</button></form></td></tr>)}</tbody>
    </table>{!tecnicos.length && <p className="py-8 text-center text-sm text-slate-500">Nenhum técnico cadastrado.</p>}</section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="mb-5 font-semibold">Cadastrar técnico</h2>
      <form action={criarTecnico} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <label className="form-label">Nome<input className="form-input" name="nome" minLength={2} maxLength={120} required /></label>
        <label className="form-label">E-mail<input className="form-input" name="email" type="email" maxLength={254} required /></label>
        <label className="form-label">Senha inicial (mínimo 12 caracteres)<input className="form-input" name="senha" type="password" minLength={12} autoComplete="new-password" required /></label>
        <div className="md:col-span-2 xl:col-span-3"><button className="primary-button">Cadastrar técnico</button></div>
      </form>
    </section>
  </div>;
}
