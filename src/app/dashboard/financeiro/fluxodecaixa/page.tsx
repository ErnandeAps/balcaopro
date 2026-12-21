import { Perfil, Prisma } from "@prisma/client";
import Link from "next/link";
import { dashboardContext } from "@/lib/dashboard";
import { currency } from "@/lib/formats";
import { saldoPendente } from "@/lib/financeiro";
import { withTenantPageRole } from "@/lib/tenant-page";
import { salvarConta } from "../actions";

type Props = { searchParams: Promise<{ erro?: string; salvo?: string }> };
const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });

export default async function FluxoDeCaixa({ searchParams }: Props) {
  const { usuarioId, empresaId } = await dashboardContext();
  const params = await searchParams;
  const { contas, lancamentos, pagamentos } = await withTenantPageRole(usuarioId, empresaId,
    [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.FINANCEIRO], async (tx) => ({
      contas: await tx.contaFinanceira.findMany({ where: { empresaId }, orderBy: { nome: "asc" } }),
      lancamentos: await tx.lancamentoFinanceiro.findMany({ where: { empresaId }, include: { pagamentos: true } }),
      pagamentos: await tx.pagamentoFinanceiro.findMany({ where: { empresaId }, orderBy: { dataPagamento: "desc" }, take: 100, include: { lancamento: { include: { conta: true } } } }),
    }));
  const initial = contas.reduce((sum, c) => sum.plus(c.saldoInicial), new Prisma.Decimal(0));
  let realizado = initial;
  let previstoEntradas = new Prisma.Decimal(0);
  let previstoSaidas = new Prisma.Decimal(0);
  for (const l of lancamentos) {
    const pending = saldoPendente(l.valor, l.pagamentos);
    const paid = l.valor.minus(pending);
    realizado = l.tipo === "RECEBER" ? realizado.plus(paid) : realizado.minus(paid);
    if (l.status !== "CANCELADO" && pending.gt(0)) {
      if (l.tipo === "RECEBER") previstoEntradas = previstoEntradas.plus(pending);
      else previstoSaidas = previstoSaidas.plus(pending);
    }
  }
  const projected = realizado.plus(previstoEntradas).minus(previstoSaidas);
  return <div>
    <p className="text-sm font-medium text-emerald-700">Financeiro</p><h1 className="mt-1 text-2xl font-semibold">Fluxo de caixa</h1>
    <p className="mt-2 text-sm text-slate-500">Saldo realizado pelas baixas e previsão separada pelos valores ainda pendentes.</p>
    <div className="mt-4 flex flex-wrap gap-3">
      <Link className="secondary-button" href="/dashboard/financeiro/contasareceber">Lançar entrada</Link>
      <Link className="secondary-button" href="/dashboard/financeiro/contasapagar">Lançar saída</Link>
    </div>
    {params.salvo && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">Conta salva.</p>}
    {params.erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">{params.erro === "duplicado" ? "Conta já cadastrada." : "Confira os dados informados."}</p>}
    <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {[["Saldo realizado", realizado], ["Entradas previstas", previstoEntradas], ["Saídas previstas", previstoSaidas], ["Saldo previsto", projected]].map(([label, valor]) =>
        <article className="rounded-2xl border border-slate-200 bg-white p-5" key={String(label)}><p className="text-sm text-slate-500">{String(label)}</p><p className="mt-3 text-xl font-semibold">{currency.format(Number(valor))}</p></article>)}
    </section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Contas financeiras</h2><p className="mt-1 text-sm text-slate-500">Informe o saldo inicial apenas ao criar cada conta.</p>
      <ul className="mt-4 divide-y divide-slate-100">{contas.map((c) => <li className="py-2 text-sm" key={c.id}>{c.nome} · Saldo inicial {currency.format(Number(c.saldoInicial))}</li>)}</ul>
      <form action={salvarConta} className="mt-4 flex flex-wrap items-end gap-4">
        <label className="form-label">Nome<input className="form-input" name="nome" required /></label>
        <label className="form-label">Saldo inicial (R$)<input className="form-input" name="saldoInicial" defaultValue="0.00" required /></label>
        <button className="primary-button">Criar conta</button>
      </form>
    </section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Valores previstos por vencimento</h2>
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50"><tr>{["Vencimento", "Descrição", "Tipo", "Pendente"].map((x) => <th className="p-3" key={x}>{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{lancamentos
        .map((l) => ({ ...l, pendente: saldoPendente(l.valor, l.pagamentos) }))
        .filter((l) => l.status !== "CANCELADO" && l.pendente.gt(0))
        .sort((a, b) => a.dataVencimento.getTime() - b.dataVencimento.getTime())
        .map((l) => <tr key={l.id}><td className="p-3">{fmt.format(l.dataVencimento)}</td><td className="p-3">{l.descricao}</td><td className="p-3">{l.tipo === "RECEBER" ? "Entrada" : "Saída"}</td><td className="p-3">{currency.format(Number(l.pendente))}</td></tr>)}</tbody></table>
      </div>
    </section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Últimas baixas</h2><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50"><tr>{["Data", "Descrição", "Conta", "Tipo", "Valor"].map((x) => <th className="p-3" key={x}>{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{pagamentos.map((p) => <tr key={p.id}><td className="p-3">{fmt.format(p.dataPagamento)}</td><td className="p-3">{p.lancamento.descricao}</td><td className="p-3">{p.lancamento.conta.nome}</td><td className="p-3">{p.lancamento.tipo === "RECEBER" ? "Entrada" : "Saída"}</td><td className="p-3">{currency.format(Number(p.valor))}</td></tr>)}</tbody></table>
      {pagamentos.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Nenhuma baixa registrada.</p>}</div>
    </section>
  </div>;
}
