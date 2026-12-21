import { Perfil, TipoLancamento } from "@prisma/client";
import Link from "next/link";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { currency } from "@/lib/formats";
import { saldoPendente } from "@/lib/financeiro";
import { withTenantPageRole } from "@/lib/tenant-page";
import { baixarLancamento, cancelarLancamento, criarLancamento, editarLancamento } from "./actions";

type Props = { tipo: TipoLancamento; params: { erro?: string; salvo?: string; editar?: string } };
const roles = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.FINANCEIRO];
const dateFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });

export async function Contas({ tipo, params }: Props) {
  const { usuarioId, empresaId } = await dashboardContext();
  const { lancamentos, categorias, contas, clientes } = await withTenantPageRole(usuarioId, empresaId, roles, async (tx) => ({
    lancamentos: await tx.lancamentoFinanceiro.findMany({
      where: { empresaId, tipo }, orderBy: { dataVencimento: "asc" }, take: 100,
      include: { pagamentos: { orderBy: { dataPagamento: "desc" } }, categoria: true, conta: true },
    }),
    categorias: await tx.categoriaFinanceira.findMany({ where: { empresaId, tipo: tipo === "PAGAR" ? "DESPESA" : "RECEITA" }, orderBy: { nome: "asc" } }),
    contas: await tx.contaFinanceira.findMany({ where: { empresaId }, orderBy: { nome: "asc" } }),
    clientes: await tx.cliente.findMany({ where: { empresaId, ativo: true }, orderBy: { nomeRazao: "asc" }, select: { id: true, nomeRazao: true } }),
  }));
  const title = tipo === "PAGAR" ? "Contas a pagar" : "Contas a receber";
  const editId = z.string().uuid().safeParse(params.editar);
  const atual = editId.success ? lancamentos.find((item) => item.id === editId.data) : undefined;
  const path = tipo === "PAGAR" ? "contasapagar" : "contasareceber";
  return <div>
    <p className="text-sm font-medium text-emerald-700">Financeiro</p><h1 className="mt-1 text-2xl font-semibold">{title}</h1>
    {params.salvo && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">Operação concluída.</p>}
    {params.erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">
      {params.erro === "baixa_invalida" ? "A baixa excede o saldo pendente ou o lançamento está cancelado." : params.erro === "possui_baixas" ? "Não é possível cancelar lançamento com baixas registradas." : params.erro === "data_futura" ? "A data da baixa não pode estar no futuro." : "Confira os dados informados."}
    </p>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex justify-between"><h2 className="font-semibold">{atual ? "Editar lançamento" : "Novo lançamento"}</h2>{atual && <Link className="text-sm text-emerald-700" href={`/dashboard/financeiro/${path}`}>Novo lançamento</Link>}</div>
      {params.editar && !atual && <p role="alert" className="mb-4 text-rose-700">Lançamento não encontrado entre os registros exibidos.</p>}
      {(!categorias.length || !contas.length) && <p role="status" className="mb-4 text-sm text-amber-800">Cadastre uma categoria apropriada no plano de contas e uma conta no fluxo de caixa antes de lançar.</p>}
      <form action={atual ? editarLancamento : criarLancamento} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <input type="hidden" name="tipo" value={tipo} />
        {atual && <input type="hidden" name="id" value={atual.id} />}
        <label className="form-label">Descrição<input className="form-input" name="descricao" defaultValue={atual?.descricao ?? ""} required /></label>
        <label className="form-label">Valor (R$)<input className="form-input" name="valor" defaultValue={atual?.valor.toFixed(2) ?? ""} inputMode="decimal" required /></label>
        <label className="form-label">Vencimento<input className="form-input" name="dataVencimento" type="date" defaultValue={atual?.dataVencimento.toISOString().slice(0, 10)} required /></label>
        <label className="form-label">Categoria<select className="form-input" name="categoriaId" required defaultValue={atual?.categoriaId ?? ""}><option value="">Selecione</option>{categorias.map((c) => <option value={c.id} key={c.id}>{c.nome}</option>)}</select></label>
        <label className="form-label">Conta financeira<select className="form-input" name="contaId" required defaultValue={atual?.contaId ?? ""}><option value="">Selecione</option>{contas.map((c) => <option value={c.id} key={c.id}>{c.nome}</option>)}</select></label>
        <label className="form-label">Cliente (opcional)<select className="form-input" name="clienteId" defaultValue={atual?.clienteId ?? ""}><option value="">Sem cliente</option>{clientes.map((c) => <option value={c.id} key={c.id}>{c.nomeRazao}</option>)}</select></label>
        <label className="form-label">Forma de pagamento prevista<input className="form-input" name="formaPagamento" defaultValue={atual?.formaPagamento ?? ""} /></label>
        <div className="md:col-span-2 xl:col-span-3"><button className="primary-button">Salvar lançamento</button></div>
      </form>
    </section>
    <section className="mt-6 space-y-3">
      <h2 className="font-semibold">Lançamentos</h2>
      {lancamentos.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Nenhum lançamento.</p>}
      {lancamentos.map((l) => {
        const pending = saldoPendente(l.valor, l.pagamentos);
        const paid = l.valor.minus(pending);
        const active = l.status !== "CANCELADO" && pending.gt(0);
        return <article className="rounded-2xl border border-slate-200 bg-white p-5" key={l.id}>
          <div className="flex flex-wrap justify-between gap-3">
            <div><h3 className="font-semibold">{l.descricao}</h3><p className="mt-1 text-sm text-slate-500">{l.categoria.nome} · {l.conta.nome} · Vencimento {dateFormat.format(l.dataVencimento)}</p></div>
            <div className="text-sm"><p>Total: <strong>{currency.format(Number(l.valor))}</strong></p><p>Baixado: {currency.format(Number(paid))} · Pendente: {currency.format(Number(pending))}</p><p>Status: {l.status === "CANCELADO" ? "Cancelado" : pending.lte(0) ? "Pago" : paid.gt(0) ? "Parcial" : "Pendente"}</p></div>
          </div>
          {l.pagamentos.length > 0 && <details className="mt-3 text-sm text-slate-600"><summary>Histórico de baixas ({l.pagamentos.length})</summary><ul className="mt-2 space-y-1">{l.pagamentos.map((p) => <li key={p.id}>{dateFormat.format(p.dataPagamento)} — {currency.format(Number(p.valor))} {p.formaPagamento ? `· ${p.formaPagamento}` : ""}</li>)}</ul></details>}
          {active && <form action={baixarLancamento} className="mt-4 flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={l.id} /><input type="hidden" name="tipo" value={tipo} />
            <label className="form-label">Valor da baixa<input className="form-input w-36" name="valor" defaultValue={pending.toFixed(2)} required /></label>
            <label className="form-label">Data<input className="form-input" name="dataPagamento" type="date" required /></label>
            <label className="form-label">Forma<input className="form-input w-36" name="formaPagamento" /></label>
            <button className="primary-button">Registrar baixa</button>
          </form>}
          {active && l.pagamentos.length === 0 && <div className="mt-3 flex gap-4"><Link className="text-sm text-emerald-700" href={`/dashboard/financeiro/${path}?editar=${l.id}`}>Editar lançamento</Link><form action={cancelarLancamento}>
            <input type="hidden" name="id" value={l.id} /><input type="hidden" name="tipo" value={tipo} /><button className="text-sm text-rose-700">Cancelar lançamento</button>
          </form></div>}
        </article>;
      })}
    </section>
  </div>;
}
