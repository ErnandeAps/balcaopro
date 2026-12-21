import { Perfil } from "@prisma/client";
import Link from "next/link";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { dashboardContext } from "@/lib/dashboard";
import { withTenantPageRole } from "@/lib/tenant-page";
import { excluirCategoria, salvarCategoria } from "../actions";

type Props = { searchParams: Promise<{ editar?: string; erro?: string; salvo?: string; excluido?: string }> };

export default async function PlanoDeContas({ searchParams }: Props) {
  const { usuarioId, empresaId } = await dashboardContext();
  const params = await searchParams;
  const id = z.string().uuid().safeParse(params.editar);
  const categorias = await withTenantPageRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.FINANCEIRO],
    (tx) => tx.categoriaFinanceira.findMany({ where: { empresaId }, orderBy: [{ tipo: "asc" }, { nome: "asc" }] }));
  const atual = id.success ? categorias.find((c) => c.id === id.data) : undefined;
  return <div>
    <p className="text-sm font-medium text-emerald-700">Financeiro</p><h1 className="mt-1 text-2xl font-semibold">Plano de contas</h1>
    <p className="mt-2 text-sm text-slate-500">Categorias de receitas e despesas usadas nos lançamentos.</p>
    {(params.salvo || params.excluido) && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">Operação concluída.</p>}
    {params.erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">{params.erro === "em_uso" ? "Categoria em uso: não é possível excluí-la ou alterar seu tipo." : params.erro === "duplicado" ? "Categoria já cadastrada." : "Confira os dados."}</p>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="mb-4 font-semibold">Categorias</h2>
      <div className="overflow-x-auto"><table className="w-full min-w-[400px] text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-3">Nome</th><th className="p-3">Tipo</th><th className="p-3">Ações</th></tr></thead><tbody className="divide-y divide-slate-100">{categorias.map((c) => <tr key={c.id}><td className="p-3">{c.nome}</td><td className="p-3">{c.tipo === "RECEITA" ? "Receita" : "Despesa"}</td><td className="flex gap-4 p-3"><Link className="text-emerald-700" href={`/dashboard/financeiro/planodecontas?editar=${c.id}#cadastro`}>Editar</Link><ConfirmDelete id={c.id} action={excluirCategoria} /></td></tr>)}</tbody></table>
      {categorias.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Nenhuma categoria cadastrada.</p>}</div>
    </section>
    <section id="cadastro" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex justify-between"><h2 className="font-semibold">{atual ? "Editar categoria" : "Nova categoria"}</h2>{atual && <Link className="text-sm text-emerald-700" href="/dashboard/financeiro/planodecontas#cadastro">Nova categoria</Link>}</div>
      <form action={salvarCategoria} className="flex flex-wrap items-end gap-4">
        <input type="hidden" name="id" value={atual?.id ?? ""} />
        <label className="form-label">Nome<input className="form-input" name="nome" defaultValue={atual?.nome ?? ""} required /></label>
        <label className="form-label">Tipo<select className="form-input" name="tipo" defaultValue={atual?.tipo ?? "RECEITA"}><option value="RECEITA">Receita</option><option value="DESPESA">Despesa</option></select></label>
        <button className="primary-button">Salvar</button>
      </form>
    </section>
  </div>;
}
