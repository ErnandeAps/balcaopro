import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Prisma } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { saldoPendente } from "@/lib/financeiro";
import { getEmpresaSelecionada, getUserEmpresas, SubscriptionBlockedError } from "@/lib/tenant";
import { perfisResumo } from "@/lib/perfis-acesso";
import { withTenantPageRole } from "@/lib/tenant-page";

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const date = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
});

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const cookieStore = await cookies();
  const empresa = await getEmpresaSelecionada(
    session.user.id,
    cookieStore.get("activeEmpresaId")?.value,
  );
  if (!empresa) redirect("/dashboard");
  const membership = (await getUserEmpresas(session.user.id)).find((item) => item.empresa.id === empresa.id);
  if (!membership) redirect("/login");
  if (membership.perfil === "FINANCEIRO") redirect("/dashboard/financeiro");
  if (membership.perfil === "TECNICO_MECANICO" || membership.perfil === "ATENDENTE_BALCAO") redirect("/dashboard/ordens");

  let summary;
  try {
    summary = await withTenantPageRole(session.user.id, empresa.id, perfisResumo, async (tx) => {
      const [clientes, ordens, ordensAbertas, pendencias, recentes] =
        await Promise.all([
          tx.cliente.count({ where: { empresaId: empresa.id } }),
          tx.ordemServico.count({ where: { empresaId: empresa.id } }),
          tx.ordemServico.count({
            where: {
              empresaId: empresa.id,
              status: {
                notIn: ["ENTREGUE", "CANCELADA"],
              },
            },
          }),
          tx.lancamentoFinanceiro.findMany({
            where: { empresaId: empresa.id, tipo: "RECEBER", status: { in: ["PENDENTE", "ATRASADO"] } },
            select: { valor: true, pagamentos: { select: { valor: true } } },
          }),
          tx.ordemServico.findMany({
            where: { empresaId: empresa.id },
            take: 5,
            orderBy: { dataEntrada: "desc" },
            include: { cliente: { select: { nomeRazao: true } } },
          }),
        ]);
      return {
        clientes, ordens, ordensAbertas, recentes,
        pendencias: pendencias.reduce(
          (sum, item) => sum.plus(saldoPendente(item.valor, item.pagamentos)),
          new Prisma.Decimal(0),
        ),
      };
    });
  } catch (error) {
    if (error instanceof SubscriptionBlockedError) {
      redirect("/assinatura-bloqueada");
    }
    throw error;
  }

  const cards = [
    {
      label: "Clientes cadastrados",
      value: summary.clientes.toLocaleString("pt-BR"),
      note: "Na empresa ativa",
      icon: UsersRound,
      iconClass: "bg-sky-50 text-sky-700",
      trend: "Base de clientes",
    },
    {
      label: "Ordens em andamento",
      value: summary.ordensAbertas.toLocaleString("pt-BR"),
      note: `${summary.ordens.toLocaleString("pt-BR")} ordens no total`,
      icon: ClipboardCheck,
      iconClass: "bg-emerald-50 text-emerald-700",
      trend: "Acompanhe a operação",
    },
    {
      label: "A receber",
      value: brl.format(Number(summary.pendencias)),
      note: "Lançamentos pendentes",
      icon: CircleDollarSign,
      iconClass: "bg-violet-50 text-violet-700",
      trend: "Financeiro",
    },
  ];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-emerald-700">Painel de operação</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 md:text-[28px]">
            Visão geral
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Resumo atualizado dos principais indicadores da sua empresa.
          </p>
        </div>
        <Link className="primary-button" href="/dashboard/ordens">
          Acompanhar ordens <ArrowRight size={16} />
        </Link>
      </div>

      <section
        aria-label="Indicadores principais"
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
      >
        {cards.map(({ label, value, note, icon: Icon, iconClass, trend }) => (
          <Card key={label}>
            <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <p className="mt-3 text-[26px] font-semibold tracking-tight text-slate-950">
                  {value}
                </p>
              </div>
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconClass}`}>
                <Icon size={19} strokeWidth={1.8} />
              </span>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-xs text-slate-500">{note}</span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                {trend} <ArrowUpRight size={13} />
              </span>
            </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="mt-7 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/30">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-900">Ordens recentes</h2>
              <p className="mt-1 text-xs text-slate-500">
                Últimos atendimentos registrados
              </p>
            </div>
            <Link
              className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 hover:text-emerald-800"
              href="/dashboard/ordens"
            >
              Ver todas <ArrowRight size={15} />
            </Link>
          </div>
          {summary.recentes.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <ClipboardCheck className="mx-auto text-slate-300" size={30} />
              <p className="mt-3 text-sm font-medium text-slate-700">
                Nenhuma ordem de serviço por aqui
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Quando registrar uma OS, ela aparecerá neste resumo.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.recentes.map((ordem) => (
                <div
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                  key={ordem.id}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
                      <ClipboardCheck size={17} />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        OS #{ordem.numeroSequencial} · {ordem.cliente.nomeRazao}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {ordem.defeitoRelatado}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                      {ordem.status.replaceAll("_", " ")}
                    </span>
                    <span className="text-xs text-slate-500">
                      {date.format(ordem.dataEntrada)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/30">
          <h2 className="font-semibold text-slate-900">Acesso rápido</h2>
          <p className="mt-1 text-xs text-slate-500">
            Vá direto para as áreas mais utilizadas
          </p>
          <div className="mt-5 space-y-3">
            <Link
              className="group flex items-center justify-between rounded-xl border border-slate-100 p-3.5 transition hover:border-emerald-200 hover:bg-emerald-50/50"
              href="/dashboard/clientes"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                  <UsersRound size={17} />
                </span>
                <span>
                  <span className="block text-sm font-medium text-slate-800">Clientes</span>
                  <span className="mt-0.5 block text-xs text-slate-500">Consultar e cadastrar</span>
                </span>
              </span>
              <ArrowRight className="text-slate-400 transition group-hover:text-emerald-700" size={16} />
            </Link>
            <Link
              className="group flex items-center justify-between rounded-xl border border-slate-100 p-3.5 transition hover:border-emerald-200 hover:bg-emerald-50/50"
              href="/dashboard/financeiro"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                  <Clock3 size={17} />
                </span>
                <span>
                  <span className="block text-sm font-medium text-slate-800">Financeiro</span>
                  <span className="mt-0.5 block text-xs text-slate-500">Contas e recebimentos</span>
                </span>
              </span>
              <ArrowRight className="text-slate-400 transition group-hover:text-emerald-700" size={16} />
            </Link>
            <Link
              className="group flex items-center justify-between rounded-xl border border-slate-100 p-3.5 transition hover:border-emerald-200 hover:bg-emerald-50/50"
              href="/dashboard/pecas"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <ArrowDownRight size={17} />
                </span>
                <span>
                  <span className="block text-sm font-medium text-slate-800">Peças e produtos</span>
                  <span className="mt-0.5 block text-xs text-slate-500">Catálogo e posição de estoque</span>
                </span>
              </span>
              <ArrowRight className="text-slate-400 transition group-hover:text-emerald-700" size={16} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
