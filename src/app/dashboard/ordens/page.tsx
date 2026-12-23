import { ClipboardCheck, Search } from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { StatusOS } from "@prisma/client";
import { auth } from "@/auth";
import { getEmpresaSelecionada, SubscriptionBlockedError } from "@/lib/tenant";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOrdens } from "@/lib/perfis-acesso";

type OrdensPageProps = {
  searchParams: Promise<{ q?: string; status?: string }>;
};

const statusLabels: Record<string, string> = {
  ABERTA: "Aberta",
  EM_ANALISE: "Em análise",
  AGUARDANDO_PECA: "Aguardando peça",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  EM_EXECUCAO: "Em execução",
  AGUARDANDO_FATURAMENTO: "Aguardando faturamento",
  CONCLUIDA: "Concluída",
  AGUARDANDO_RETIRADA: "Aguardando retirada",
  ENTREGUE: "Entregue",
  CANCELADA: "Cancelada",
};

const statusStyles: Record<string, string> = {
  ABERTA: "bg-sky-50 text-sky-700",
  EM_ANALISE: "bg-indigo-50 text-indigo-700",
  AGUARDANDO_PECA: "bg-amber-50 text-amber-800",
  AGUARDANDO_APROVACAO: "bg-orange-50 text-orange-800",
  EM_EXECUCAO: "bg-violet-50 text-violet-700",
  AGUARDANDO_FATURAMENTO: "bg-cyan-50 text-cyan-700",
  CONCLUIDA: "bg-emerald-50 text-emerald-700",
  AGUARDANDO_RETIRADA: "bg-teal-50 text-teal-700",
  ENTREGUE: "bg-slate-100 text-slate-600",
  CANCELADA: "bg-rose-50 text-rose-700",
};
export default async function OrdensPage({ searchParams }: OrdensPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const cookieStore = await cookies();
  const empresa = await getEmpresaSelecionada(
    session.user.id,
    cookieStore.get("activeEmpresaId")?.value,
  );
  if (!empresa) redirect("/dashboard");

  const { q, status } = await searchParams;
  const selectedStatus = Object.values(StatusOS).find((value) => value === status);
  const numero = q?.trim().replace(/^#/, "");
  const numeroBusca = numero && /^[1-9]\d*$/.test(numero) && Number(numero) <= 2147483647 ? Number(numero) : null;
  const { ordens, perfil } = await withTenantPageRole(session.user.id, empresa.id, perfisOrdens, async (tx) => ({
    perfil: (await tx.usuarioEmpresa.findFirstOrThrow({ where: { usuarioId: session.user.id, empresaId: empresa.id, ativo: true }, select: { perfil: true } })).perfil,
    ordens: await tx.ordemServico.findMany({
      where: {
        empresaId: empresa.id,
        ...(selectedStatus ? { status: selectedStatus } : {}),
        ...(q
          ? {
              OR: [
                ...(numeroBusca !== null ? [{ numeroSequencial: numeroBusca }] : []),
                { defeitoRelatado: { contains: q, mode: "insensitive" as const } },
                { cliente: { nomeRazao: { contains: q, mode: "insensitive" as const } } },
                { objeto: { is: { tipo: "EQUIPAMENTO", identificadorPrincipal: { contains: q, mode: "insensitive" as const } } } },
              ],
            }
          : {}),
      },
      take: 100,
      orderBy: { dataEntrada: "desc" },
      include: {
        cliente: { select: { nomeRazao: true } },
        objeto: { select: { tipo: true, identificadorPrincipal: true } },
      },
    }),
  })).catch((error: unknown) => {
    if (error instanceof SubscriptionBlockedError) redirect("/assinatura-bloqueada");
    throw error;
  });

  return (
    <div>
      <div className="mb-7">
        <p className="text-sm font-medium text-emerald-700">Atendimentos</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
          Ordens de serviço
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Acompanhe os serviços registrados para {empresa.nomeFantasia}.
        </p>
        {perfil !== "TECNICO_MECANICO" && <Link className="primary-button mt-4 inline-flex" href="/dashboard/ordens/cadastro">Nova ordem</Link>}
      </div>
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/30">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">Ordens registradas</h2>
            <p className="mt-1 text-xs text-slate-500">Mostrando até 100 registros</p>
          </div>
          <form action="/dashboard/ordens" className="flex flex-wrap gap-2" method="get">
            <label className="relative">
              <span className="sr-only">Buscar ordens</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                className="w-52 rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                defaultValue={q}
                name="q"
                placeholder="Número, cliente ou defeito"
              />
            </label>
            <select
              aria-label="Filtrar por status"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"
              defaultValue={status ?? ""}
              name="status"
            >
              <option value="">Todos os status</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <button className="secondary-button !px-3 !py-2" type="submit">Filtrar</button>
          </form>
        </div>
        {ordens.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <ClipboardCheck className="mx-auto text-slate-300" size={30} />
            <p className="mt-3 text-sm font-medium text-slate-700">
              Nenhuma ordem de serviço encontrada
            </p>
            <p className="mt-1 text-sm text-slate-500">
              As ordens da empresa serão exibidas aqui.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50/80 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">OS</th>
                  <th className="px-5 py-3 font-medium">Cliente</th>
                  <th className="px-5 py-3 font-medium">Número de série</th>
                  <th className="px-5 py-3 font-medium">Defeito relatado</th>
                  <th className="px-5 py-3 font-medium">Entrada</th>
                  <th className="sticky right-0 z-10 whitespace-nowrap border-l border-slate-200 bg-slate-50 px-3 py-3 font-medium" scope="col">
                    <div className="flex items-center justify-between gap-4"><span>Status</span><span>Ações</span></div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ordens.map((ordem) => (
                  <tr className="group hover:bg-slate-50/70" key={ordem.id}>
                    <td className="px-5 py-3.5 font-semibold text-slate-800">
                      #{ordem.numeroSequencial}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{ordem.cliente.nomeRazao}</td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {ordem.objeto?.tipo === "EQUIPAMENTO" ? ordem.objeto.identificadorPrincipal : "—"}
                    </td>
                    <td className="max-w-sm truncate px-5 py-3.5 text-slate-600">
                      {ordem.defeitoRelatado}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {new Intl.DateTimeFormat("pt-BR").format(ordem.dataEntrada)}
                    </td>
                    <td className="sticky right-0 z-[1] whitespace-nowrap border-l border-slate-100 bg-white px-3 py-3.5 group-hover:bg-slate-50">
                      <div className="flex items-center justify-between gap-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[ordem.status]}`}>
                          {statusLabels[ordem.status]}
                        </span>
                        <Link className="text-emerald-700 hover:underline" href={`/dashboard/ordens/cadastro?id=${ordem.id}`}>Abrir<span className="sr-only"> ordem #{ordem.numeroSequencial}</span></Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
