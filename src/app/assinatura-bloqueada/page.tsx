import { AlertTriangle, ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { switchEmpresa } from "@/app/dashboard/actions";
import { acessoEmpresaBloqueado } from "@/lib/acesso-empresa";
import {
  getUserEmpresas,
  getPendingMensalidade,
  TenantAccessError,
} from "@/lib/tenant";

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export default async function AssinaturaBloqueadaPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const cookieStore = await cookies();
  let empresas;
  try {
    empresas = (await getUserEmpresas(session.user.id)).map(({ empresa }) => empresa);
  } catch (error) {
    if (error instanceof TenantAccessError) redirect("/login");
    throw error;
  }
  const empresa = empresas.find((item) => item.id === cookieStore.get("activeEmpresaId")?.value) ?? empresas[0];
  if (!empresa) redirect("/dashboard");
  if (!acessoEmpresaBloqueado(empresa)) {
    redirect("/dashboard");
  }

  const assinaturaBloqueada = ["BLOQUEADA", "CANCELADA"].includes(empresa.statusAssinatura);
  let mensalidade;
  if (assinaturaBloqueada) {
    try {
      mensalidade = await getPendingMensalidade(session.user.id, empresa.id);
    } catch (error) {
      if (error instanceof TenantAccessError) redirect("/login");
      throw error;
    }
  }
  const parsedUrl = mensalidade?.linkPagamento
    ? z.string().url().safeParse(mensalidade.linkPagamento)
    : null;
  const paymentUrl =
    parsedUrl?.success &&
    ["https:", "http:"].includes(new URL(parsedUrl.data).protocol)
      ? parsedUrl.data
      : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f3f6f9] px-4 py-12">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/50 sm:p-9">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <AlertTriangle size={23} />
        </div>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-700">
          BalcãoPro · Assinatura
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
          Acesso temporariamente indisponível
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          O acesso de <strong>{empresa.nomeFantasia}</strong> está bloqueado.
          {empresa.acessoBloqueado && " O bloqueio foi aplicado pela administração da revenda."}
          {assinaturaBloqueada && (empresa.statusAssinatura === "CANCELADA" ? " A assinatura está cancelada." : " A assinatura está bloqueada.")}
          {assinaturaBloqueada && empresa.motivoBloqueio ? ` ${empresa.motivoBloqueio}` : ""}
        </p>

        {mensalidade && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Mensalidade {mensalidade.competencia}
            </p>
            <p className="mt-1 text-xl font-semibold text-slate-950">
              {moeda.format(Number(mensalidade.valor))}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Vencimento:{" "}
              {new Intl.DateTimeFormat("pt-BR").format(mensalidade.dataVencimento)}
            </p>
          </div>
        )}

        {assinaturaBloqueada && paymentUrl ? (
          <a
            className="primary-button mt-6 w-full"
            href={paymentUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            Abrir link de pagamento <ExternalLink size={16} />
          </a>
        ) : assinaturaBloqueada ? (
          <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-900">
            Não há um link de pagamento disponível no momento. Entre em contato
            com o suporte da revenda para regularizar a assinatura.
          </p>
        ) : (
          <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-900">
            Entre em contato com a administração da revenda para solicitar a liberação.
          </p>
        )}

        {empresas.length > 1 && (
          <form action={switchEmpresa} className="mt-6 grid gap-2">
            <label className="form-label" htmlFor="outra-empresa">Escolher outra empresa</label>
            <select className="form-input" defaultValue={empresa.id} id="outra-empresa" name="empresaId">
              {empresas.map((item) => <option key={item.id} value={item.id}>{item.nomeFantasia}</option>)}
            </select>
            <button className="secondary-button" type="submit">Trocar empresa</button>
          </form>
        )}

        <Link
          className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
          href="/login"
        >
          <ArrowLeft size={15} /> Voltar ao login
        </Link>
      </section>
    </main>
  );
}
