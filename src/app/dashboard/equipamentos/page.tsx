import { Perfil } from "@prisma/client";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { dashboardContext } from "@/lib/dashboard";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOperacionais } from "@/lib/perfis-acesso";
import { excluirEquipamento, salvarEquipamento } from "./actions";

type Props = { searchParams: Promise<{ editar?: string; erro?: string; salvo?: string; excluido?: string }> };

export default async function EquipamentosPage({ searchParams }: Props) {
  const { usuarioId, empresaId, segmento } = await dashboardContext();
  if (segmento === "AUTO_PECAS_OFICINA") redirect("/dashboard");
  const params = await searchParams;
  const id = z.string().uuid().safeParse(params.editar);
  const { equipamentos, perfil } = await withTenantPageRole(usuarioId, empresaId, perfisOperacionais, async (tx) => ({
    equipamentos: await tx.equipamentoCatalogo.findMany({ where: { empresaId }, orderBy: [{ descricao: "asc" }, { marca: "asc" }, { modelo: "asc" }] }),
    perfil: await tx.usuarioEmpresa.findFirst({ where: { empresaId, usuarioId, ativo: true }, select: { perfil: true } }),
  }));
  const podeEditar = perfil?.perfil === Perfil.ADMIN_EMPRESA || perfil?.perfil === Perfil.GERENTE || perfil?.perfil === Perfil.ATENDENTE_BALCAO;
  const atual = id.success ? equipamentos.find((item) => item.id === id.data) : undefined;
  return <div>
    <p className="text-sm font-medium text-emerald-700">Assistência técnica</p><h1 className="mt-1 text-2xl font-semibold">Catálogo de equipamentos</h1>
    <p className="mt-2 text-sm text-slate-500">Modelos disponíveis para registrar equipamentos dos clientes nas ordens de serviço.</p>
    {(params.salvo || params.excluido) && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">Operação concluída.</p>}
    {params.erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">{params.erro === "duplicado" ? "Esse equipamento já está cadastrado." : "Confira os dados informados."}</p>}
    {params.editar && !atual && <p role="alert" className="mt-5 text-rose-700">Equipamento não encontrado.</p>}
    <section className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5">
      <table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50"><tr>{["Descrição", "Marca", "Modelo", "Situação", ...(podeEditar ? ["Ações"] : [])].map((x) => <th className="p-3" key={x}>{x}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{equipamentos.map((item) => <tr key={item.id}><td className="p-3">{item.descricao}</td><td className="p-3">{item.marca}</td><td className="p-3">{item.modelo}</td><td className="p-3">{item.ativo ? "Ativo" : "Inativo"}</td>{podeEditar && <td className="flex gap-4 p-3"><Link href={`/dashboard/equipamentos?editar=${item.id}#cadastro`} className="text-emerald-700">Editar</Link><ConfirmDelete id={item.id} action={excluirEquipamento} /></td>}</tr>)}</tbody>
      </table>
      {!equipamentos.length && <p className="py-8 text-center text-sm text-slate-500">Nenhum equipamento cadastrado.</p>}
    </section>
    {podeEditar && <section id="cadastro" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-5 flex justify-between"><h2 className="font-semibold">{atual ? "Editar equipamento" : "Cadastrar equipamento"}</h2>{atual && <Link className="text-sm text-emerald-700" href="/dashboard/equipamentos#cadastro">Novo equipamento</Link>}</div>
      <form action={salvarEquipamento} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <input type="hidden" name="id" value={atual?.id ?? ""} />
        <label className="form-label">Descrição<input className="form-input" name="descricao" maxLength={160} defaultValue={atual?.descricao ?? ""} required /></label>
        <label className="form-label">Marca<input className="form-input" name="marca" maxLength={100} defaultValue={atual?.marca ?? ""} required /></label>
        <label className="form-label">Modelo<input className="form-input" name="modelo" maxLength={120} defaultValue={atual?.modelo ?? ""} required /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="ativo" defaultChecked={atual?.ativo ?? true} /> Equipamento ativo</label>
        <div className="md:col-span-2 xl:col-span-3"><button className="primary-button">Salvar equipamento</button></div>
      </form>
    </section>}
  </div>;
}
