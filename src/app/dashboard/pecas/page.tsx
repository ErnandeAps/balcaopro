import Link from "next/link";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { dashboardContext } from "@/lib/dashboard";
import { currency } from "@/lib/formats";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOperacionais } from "@/lib/perfis-acesso";
import { excluirPeca, salvarPeca } from "../catalogo-actions";

type Props = { searchParams: Promise<{ q?: string; editar?: string; erro?: string; salvo?: string; excluido?: string }> };

export default async function PecasPage({ searchParams }: Props) {
  const { usuarioId, empresaId } = await dashboardContext();
  const { q, editar, erro, salvo, excluido } = await searchParams;
  const editId = z.string().uuid().safeParse(editar);
  const { pecas, atual } = await withTenantPageRole(usuarioId, empresaId, perfisOperacionais, async (tx) => ({
    pecas: await tx.pecaProduto.findMany({
      where: { empresaId, ...(q ? { OR: [
        { nome: { contains: q, mode: "insensitive" } },
        { codigoSku: { contains: q, mode: "insensitive" } },
        { codigoFabricante: { contains: q, mode: "insensitive" } },
      ] } : {}) },
      orderBy: { nome: "asc" }, take: 100,
    }),
    atual: editId.success ? await tx.pecaProduto.findFirst({ where: { id: editId.data, empresaId } }) : null,
  }));
  const aplicacao = Array.isArray(atual?.aplicacaoVeiculosModelos)
    ? atual.aplicacaoVeiculosModelos.filter((v): v is string => typeof v === "string").join(", ")
    : typeof atual?.aplicacaoVeiculosModelos === "string" ? atual.aplicacaoVeiculosModelos : "";
  const fields = [
    ["codigoSku", "Código SKU", atual?.codigoSku ?? "", true],
    ["nome", "Nome", atual?.nome ?? "", true],
    ["codigoFabricante", "Código fabricante", atual?.codigoFabricante ?? "", false],
    ["codigoBarrasEan", "Código de barras EAN", atual?.codigoBarrasEan ?? "", false],
    ["marcaPeca", "Marca", atual?.marcaPeca ?? "", false],
    ["aplicacao", "Aplicação / compatibilidade", aplicacao, false],
    ["localizacaoFisica", "Localização física", atual?.localizacaoFisica ?? "", false],
    ["precoCusto", "Preço de custo (R$)", atual?.precoCusto.toString() ?? "0.00", true],
    ["margemLucro", "Margem de lucro (%)", atual?.margemLucro.toString() ?? "0.00", true],
    ["precoVenda", "Preço de venda (R$)", atual?.precoVenda.toString() ?? "0.00", true],
    ["estoqueMinimo", "Estoque mínimo", atual?.estoqueMinimo.toString() ?? "0", true],
  ] as const;
  return <div>
    <p className="text-sm font-medium text-emerald-700">Catálogo</p>
    <h1 className="mt-1 text-2xl font-semibold">Peças e produtos</h1>
    {(salvo || excluido) && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">{salvo ? "Produto salvo." : "Produto excluído."}</p>}
    {erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">{erro === "em_uso" ? "Produto possui movimentações ou itens vinculados; desative-o para preservar o histórico." : erro === "duplicado" ? "Este SKU já existe." : "Confira os dados informados."}</p>}
    {editar && !atual && <p role="alert" className="mt-5 text-rose-700">Produto não encontrado.</p>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <form className="mb-4 flex gap-2" method="get"><input className="form-input max-w-sm" name="q" defaultValue={q} placeholder="Nome, SKU ou fabricante" aria-label="Buscar produtos" /><button className="secondary-button">Buscar</button></form>
      <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm">
        <thead className="bg-slate-50"><tr>{["Nome", "SKU", "Estoque", "Preço", "Situação", "Ações"].map((x) => <th className="p-3" key={x}>{x}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{pecas.map((p) => <tr key={p.id}><td className="p-3">{p.nome}</td><td className="p-3">{p.codigoSku}</td><td className="p-3">{p.estoqueAtual.toString()} {p.unidade}</td><td className="p-3">{currency.format(Number(p.precoVenda))}</td><td className="p-3">{p.ativo ? "Ativo" : "Inativo"}</td><td className="flex gap-4 p-3"><Link className="text-emerald-700" href={`/dashboard/pecas?editar=${p.id}#cadastro`}>Editar</Link><ConfirmDelete id={p.id} action={excluirPeca} /></td></tr>)}</tbody>
      </table>{pecas.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Nenhum produto encontrado.</p>}</div>
    </section>
    <section id="cadastro" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-5 flex justify-between"><h2 className="font-semibold">{atual ? "Editar produto" : "Cadastrar produto"}</h2>{atual && <Link className="text-sm text-emerald-700" href="/dashboard/pecas#cadastro">Novo produto</Link>}</div>
      <form action={salvarPeca} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <input type="hidden" name="id" value={atual?.id ?? ""} />
        {fields.map(([name, label, value, required]) => <label className="form-label" key={name}>{label}<input className="form-input" name={name} defaultValue={value} required={required} /></label>)}
        <label className="form-label">Unidade<select className="form-input" name="unidade" defaultValue={atual?.unidade ?? "UN"}>{["UN", "JG", "KT", "LT", "MT"].map((unit) => <option key={unit}>{unit}</option>)}</select></label>
        {!atual && <label className="form-label">Estoque inicial<input className="form-input" name="estoqueInicial" defaultValue="0" required /></label>}
        {atual && <p className="text-sm text-slate-500">Estoque atual: {atual.estoqueAtual.toString()} {atual.unidade}. Alterações de saldo exigirão movimentação.</p>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="ativo" defaultChecked={atual?.ativo ?? true} /> Produto ativo</label>
        <div className="md:col-span-2 xl:col-span-3"><button className="primary-button">Salvar produto</button></div>
      </form>
    </section>
  </div>;
}
