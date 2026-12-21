import { ArrowRight, BookOpen, CircleDollarSign, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { dashboardContext } from "@/lib/dashboard";
import { perfisFinanceiro } from "@/lib/perfis-acesso";
import { withTenantPageRole } from "@/lib/tenant-page";

const links = [
  { href: "/dashboard/financeiro/fluxodecaixa", title: "Fluxo de caixa", description: "Saldos, baixas e previsão de entradas e saídas.", icon: CircleDollarSign },
  { href: "/dashboard/financeiro/planodecontas", title: "Plano de contas", description: "Categorias de receitas e despesas.", icon: BookOpen },
  { href: "/dashboard/financeiro/contasapagar", title: "Contas a pagar", description: "Cadastre despesas e registre pagamentos parciais.", icon: TrendingDown },
  { href: "/dashboard/financeiro/contasareceber", title: "Contas a receber", description: "Cadastre receitas e registre recebimentos parciais.", icon: TrendingUp },
];

export default async function FinanceiroPage() {
  const { usuarioId, empresaId } = await dashboardContext();
  await withTenantPageRole(usuarioId, empresaId, perfisFinanceiro, async () => undefined);
  return <div>
    <p className="text-sm font-medium text-emerald-700">Gestão financeira</p>
    <h1 className="mt-1 text-2xl font-semibold">Financeiro</h1>
    <p className="mt-2 text-sm text-slate-500">Acompanhe e registre a movimentação financeira da empresa.</p>
    <div className="mt-6 grid gap-4 md:grid-cols-2">{links.map(({ href, title, description, icon: Icon }) =>
      <Link className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-300" key={href} href={href}>
        <span className="rounded-xl bg-emerald-50 p-3 text-emerald-700"><Icon size={20} /></span>
        <span className="flex-1"><span className="block font-semibold">{title}</span><span className="mt-1 block text-sm text-slate-500">{description}</span></span>
        <ArrowRight size={18} className="text-slate-400" />
      </Link>)}</div>
  </div>;
}
