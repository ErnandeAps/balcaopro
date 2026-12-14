import {
  ArrowUpRight,
  Boxes,
  BriefcaseBusiness,
  CarFront,
  ClipboardList,
  CreditCard,
  Building2,
  LayoutDashboard,
  Laptop,
  UserCog,
  Users,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth, signOut } from "@/auth";
import { switchEmpresa } from "@/app/dashboard/actions";
import { acessoEmpresaBloqueado } from "@/lib/acesso-empresa";
import { prisma } from "@/lib/prisma";
import { getUserEmpresas, TenantAccessError } from "@/lib/tenant";

const navigation = [
  { href: "/dashboard", label: "Visão geral", icon: LayoutDashboard },
  { href: "/dashboard/ordens", label: "Ordens de serviço", icon: ClipboardList },
  { href: "/dashboard/clientes", label: "Clientes", icon: Users },
  { href: "/dashboard/pecas", label: "Peças e produtos", icon: Boxes },
  { href: "/dashboard/servicos", label: "Serviços", icon: Wrench },
  { href: "/dashboard/financeiro", label: "Financeiro", icon: CreditCard },
];

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.isSuperAdmin) redirect("/admin");

  let memberships;
  try {
    memberships = await getUserEmpresas(session.user.id);
  } catch (error) {
    if (error instanceof TenantAccessError) redirect("/login");
    throw error;
  }
  const empresas = memberships.map(({ empresa }) => empresa);
  const cookiesStore = await cookies();
  const savedEmpresaId = cookiesStore.get("activeEmpresaId")?.value;
  const empresa =
    empresas.find((item) => item.id === savedEmpresaId) ?? empresas[0];

  if (!empresa) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <section className="max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <BriefcaseBusiness size={22} />
          </div>
          <h1 className="text-xl font-semibold text-slate-950">
            Nenhuma empresa vinculada
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Peça ao administrador da sua empresa para liberar seu acesso ao BalcãoPro.
          </p>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
            className="mt-6"
          >
            <button className="secondary-button" type="submit">
              Sair da conta
            </button>
          </form>
        </section>
      </main>
    );
  }

  if (acessoEmpresaBloqueado(empresa)) {
    redirect("/assinatura-bloqueada");
  }
  const cartao = await prisma.cartaoGlobal.findUniqueOrThrow({ where: { id: 1 } });
  const links = empresa.segmento === "ASSISTENCIA_TECNICA"
    ? [...navigation]
    : [...navigation.slice(0, 3), { href: "/dashboard/veiculos", label: "Veículos", icon: CarFront }, ...navigation.slice(3)];
  links.push({ href: "/dashboard/estabelecimento", label: "Estabelecimento", icon: Building2 });
  if (empresa.segmento !== "AUTO_PECAS_OFICINA") {
    links.splice(3, 0, { href: "/dashboard/equipamentos", label: "Equipamentos", icon: Laptop });
    if (memberships.find((item) => item.empresa.id === empresa.id)?.perfil === "ADMIN_EMPRESA") {
      links.splice(4, 0, { href: "/dashboard/tecnicos", label: "Técnicos", icon: UserCog });
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col bg-[#101d2d] text-slate-300 lg:flex">
        <Link className="flex h-[76px] items-center gap-3 px-6" href="/dashboard">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 font-bold text-white">
            BP
          </span>
          <span className="text-lg font-semibold tracking-tight text-white">
            Balcão<span className="text-emerald-400">Pro</span>
          </span>
        </Link>
        <div className="mx-4 mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Empresa ativa
          </p>
          <p className="mt-1 truncate text-sm font-medium text-white">
            {empresa.nomeFantasia}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {empresa.segmento === "AUTO_PECAS_OFICINA"
              ? "Autopeças e oficina"
              : empresa.segmento === "MISTO"
                ? "Operação mista"
                : "Assistência técnica"}
          </p>
        </div>
        <nav aria-label="Navegação principal" className="mt-8 space-y-1 px-3">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
              href={href}
              key={href}
            >
              <Icon size={18} strokeWidth={1.8} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto p-4">
          <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.07] p-4">
            <p className="text-sm font-medium text-white">{cartao.titulo}</p>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              {cartao.descricao}
            </p>
            <Link
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-300"
              href={cartao.destino}
            >
              {cartao.textoLink} <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 flex min-h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur md:px-8">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">
              {empresa.nomeFantasia}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {empresas.length > 1 && (
              <form action={switchEmpresa} className="hidden items-center gap-2 sm:flex">
                <label className="sr-only" htmlFor="active-company">
                  Empresa ativa
                </label>
                <select
                  className="max-w-48 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                  defaultValue={empresa.id}
                  id="active-company"
                  name="empresaId"
                >
                  {empresas.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nomeFantasia}
                    </option>
                  ))}
                </select>
                <button className="secondary-button !px-3 !py-2" type="submit">
                  Trocar
                </button>
              </form>
            )}
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <div className="hidden text-right sm:block">
              <p className="max-w-44 truncate text-sm font-medium text-slate-800">
                {session.user.name || session.user.email}
              </p>
              <p className="text-xs text-slate-500">Usuário da empresa</p>
            </div>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button className="secondary-button !px-3 !py-2" type="submit">
                Sair
              </button>
            </form>
          </div>
        </header>

        <nav aria-label="Navegação principal" className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-5 py-3 lg:hidden">
          {links.map(({ href, label }) => (
            <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
              {label}
            </Link>
          ))}
        </nav>

        <main className="mx-auto max-w-[1440px] px-5 py-7 md:px-8 md:py-9">
          {empresa.statusAssinatura === "INADIMPLENTE_AVISO" && (
            <div
              className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              role="status"
            >
              <span className="mt-0.5 font-semibold">Atenção</span>
              <p>
                Há uma mensalidade pendente. Regularize o pagamento para evitar
                a suspensão do acesso.
              </p>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
