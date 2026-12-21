import Link from "next/link";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { dashboardContext } from "@/lib/dashboard";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOperacionais } from "@/lib/perfis-acesso";
import { excluirCliente } from "./actions";
import { ClienteForm, type ClienteFormData } from "./cliente-form";

type Props = { searchParams: Promise<{ q?: string; editar?: string; erro?: string; salvo?: string; excluido?: string }> };

export default async function ClientesPage({ searchParams }: Props) {
  const { usuarioId, empresaId, segmento } = await dashboardContext();
  const { q, editar, erro, salvo, excluido } = await searchParams;
  const editId = z.string().uuid().safeParse(editar);
  const { clientes, atual } = await withTenantPageRole(usuarioId, empresaId, perfisOperacionais, async (tx) => {
    const clientes = await tx.cliente.findMany({
      where: { empresaId, ...(q ? { OR: [
        { nomeRazao: { contains: q, mode: "insensitive" } },
        { documento: { contains: q, mode: "insensitive" } },
      ] } : {}) },
      orderBy: { nomeRazao: "asc" }, take: 100,
    });
    const atual = editId.success ? await tx.cliente.findFirst({ where: { id: editId.data, empresaId } }) : null;
    return { clientes, atual };
  });
  const enderecoSchema = z.object({
    cep: z.string().nullish(), logradouro: z.string().nullish(), numero: z.string().nullish(),
    complemento: z.string().nullish(), bairro: z.string().nullish(), cidade: z.string().nullish(), uf: z.string().nullish(),
  }).safeParse(atual?.endereco);
  const endereco = enderecoSchema.success ? enderecoSchema.data : null;
  const initial: ClienteFormData | undefined = atual ? {
    id: atual.id, tipoPessoa: atual.tipoPessoa, nomeRazao: atual.nomeRazao,
    documento: atual.documento ?? "", inscricaoEstadual: atual.inscricaoEstadual ?? "",
    telefone: atual.telefone ?? "", whatsapp: atual.whatsapp ?? "",
    email: atual.email ?? "", limiteCredito: atual.limiteCredito.toString(), observacoes: atual.observacoes ?? "",
    ativo: atual.ativo, cep: endereco?.cep ?? "", logradouro: endereco?.logradouro ?? "",
    numero: endereco?.numero ?? "", complemento: endereco?.complemento ?? "",
    bairro: endereco?.bairro ?? "", cidade: endereco?.cidade ?? "", uf: endereco?.uf ?? "",
  } : undefined;

  return (
    <div>
      <p className="text-sm font-medium text-emerald-700">Relacionamento</p>
      <h1 className="mt-1 text-2xl font-semibold">Clientes</h1>
      <p className="mt-2 text-sm text-slate-500">Cadastre e consulte os clientes da empresa.</p>
      {(salvo || excluido) && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">{salvo ? "Cliente salvo." : "Cliente excluído."}</p>}
      {erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">
        {erro === "em_uso" ? "Cliente possui registros vinculados e não pode ser excluído; desative-o para preservar o histórico." : erro === "documento_duplicado" ? "Este documento já está cadastrado." : "Confira os dados informados."}
      </p>}
      {editar && !atual && <p role="alert" className="mt-5 text-rose-700">Cliente não encontrado.</p>}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <form className="mb-4 flex gap-2" method="get">
          <input className="form-input max-w-sm" name="q" defaultValue={q} placeholder="Buscar por nome ou documento" aria-label="Buscar clientes" />
          <button className="secondary-button" type="submit">Buscar</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-slate-50"><tr>{["Nome", "Documento", "Telefone", "Situação", "Ações"].map((x) => <th className="p-3" key={x}>{x}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{clientes.map((c) => <tr key={c.id}>
              <td className="p-3">{c.nomeRazao}</td><td className="p-3">{c.documento || "—"}</td>
              <td className="p-3">{c.telefone || "—"}</td><td className="p-3">{c.ativo ? "Ativo" : "Inativo"}</td>
              <td className="flex gap-4 p-3"><Link className="text-emerald-700 hover:underline" href={`/dashboard/clientes?editar=${c.id}#cadastro`}>Editar</Link>{segmento !== "ASSISTENCIA_TECNICA" && <Link className="text-emerald-700 hover:underline" href={`/dashboard/veiculos?cliente=${c.id}`}>Veículos</Link>}<ConfirmDelete id={c.id} action={excluirCliente} /></td>
            </tr>)}</tbody>
          </table>
          {clientes.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Nenhum cliente encontrado.</p>}
        </div>
      </section>
      <section id="cadastro" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-5 flex items-center justify-between"><h2 className="font-semibold">{atual ? "Editar cliente" : "Cadastrar cliente"}</h2>{atual && <Link className="text-sm text-emerald-700" href="/dashboard/clientes#cadastro">Novo cliente</Link>}</div>
        <ClienteForm key={atual?.id ?? "novo"} cliente={initial} />
      </section>
    </div>
  );
}
