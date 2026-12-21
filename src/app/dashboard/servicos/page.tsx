import Link from "next/link";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { dashboardContext } from "@/lib/dashboard";
import { currency } from "@/lib/formats";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOperacionais } from "@/lib/perfis-acesso";
import { excluirServico, salvarServico } from "../catalogo-actions";

type Props = { searchParams: Promise<{ q?: string; editar?: string; erro?: string; salvo?: string; excluido?: string }> };

export default async function ServicosPage({ searchParams }: Props) {
  const { usuarioId, empresaId } = await dashboardContext();
  const { q, editar, erro, salvo, excluido } = await searchParams;
  const editId = z.string().uuid().safeParse(editar);
  const { servicos, atual } = await withTenantPageRole(usuarioId, empresaId, perfisOperacionais, async (tx) => ({
    servicos: await tx.servicoCatalogo.findMany({
      where: { empresaId, ...(q ? { OR: [
        { nome: { contains: q, mode: "insensitive" } },
        { codigo: { contains: q, mode: "insensitive" } },
      ] } : {}) },
      orderBy: { nome: "asc" }, take: 100,
    }),
    atual: editId.success ? await tx.servicoCatalogo.findFirst({ where: { id: editId.data, empresaId } }) : null,
  }));
  return <div>
    <p className="text-sm font-medium text-emerald-700">Catálogo</p><h1 className="mt-1 text-2xl font-semibold">Serviços</h1>
    {(salvo || excluido) && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">{salvo ? "Serviço salvo." : "Serviço excluído."}</p>}
    {erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">{erro === "em_uso" ? "Serviço possui itens vinculados; desative-o para preservar o histórico." : erro === "duplicado" ? "Este código já existe." : "Confira os dados informados."}</p>}
    {editar && !atual && <p role="alert" className="mt-5 text-rose-700">Serviço não encontrado.</p>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <form className="mb-4 flex gap-2" method="get"><input className="form-input max-w-sm" name="q" defaultValue={q} placeholder="Nome ou código" aria-label="Buscar serviços" /><button className="secondary-button">Buscar</button></form>
      <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50"><tr>{["Código", "Nome", "Valor", "Situação", "Ações"].map((x) => <th className="p-3" key={x}>{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">
        {servicos.map((s) => <tr key={s.id}><td className="p-3">{s.codigo}</td><td className="p-3">{s.nome}</td><td className="p-3">{currency.format(Number(s.valorPadrao))}</td><td className="p-3">{s.ativo ? "Ativo" : "Inativo"}</td><td className="flex gap-4 p-3"><Link className="text-emerald-700" href={`/dashboard/servicos?editar=${s.id}#cadastro`}>Editar</Link><ConfirmDelete id={s.id} action={excluirServico} /></td></tr>)}
      </tbody></table>{servicos.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Nenhum serviço encontrado.</p>}</div>
    </section>
    <section id="cadastro" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-5 flex justify-between"><h2 className="font-semibold">{atual ? "Editar serviço" : "Cadastrar serviço"}</h2>{atual && <Link className="text-sm text-emerald-700" href="/dashboard/servicos#cadastro">Novo serviço</Link>}</div>
      <form action={salvarServico} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <input type="hidden" name="id" value={atual?.id ?? ""} />
        <label className="form-label">Código<input className="form-input" name="codigo" defaultValue={atual?.codigo ?? ""} required /></label>
        <label className="form-label">Nome<input className="form-input" name="nome" defaultValue={atual?.nome ?? ""} required /></label>
        <label className="form-label">Descrição<input className="form-input" name="descricao" defaultValue={atual?.descricao ?? ""} /></label>
        <label className="form-label">Valor padrão (R$)<input className="form-input" name="valorPadrao" defaultValue={atual?.valorPadrao.toString() ?? "0.00"} required /></label>
        <label className="form-label">Tempo estimado (min)<input className="form-input" type="number" min="0" name="tempoEstimadoMin" defaultValue={atual?.tempoEstimadoMin ?? 0} required /></label>
        <label className="form-label">Garantia (dias)<input className="form-input" type="number" min="0" name="garantiaDias" defaultValue={atual?.garantiaDias ?? 90} required /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="ativo" defaultChecked={atual?.ativo ?? true} /> Serviço ativo</label>
        <div className="md:col-span-2 xl:col-span-3"><button className="primary-button">Salvar serviço</button></div>
      </form>
    </section>
  </div>;
}
