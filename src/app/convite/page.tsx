import Link from "next/link";
import { auth } from "@/auth";
import { consultarConvite } from "@/lib/aceitar-convite";
import { aceitarConviteAction } from "./actions";

type Props = {
  searchParams: Promise<{ token?: string; erro?: string }>;
};

const erros: Record<string, string> = {
  convite_invalido: "Este convite é inválido, expirou ou já foi usado.",
  conta_indisponivel: "A conta convidada está inativa ou indisponível.",
  dados_invalidos: "Informe um nome e uma senha com pelo menos 12 caracteres.",
  login_obrigatorio: "Entre com a conta que recebeu o convite para aceitar o acesso.",
  empresa_indisponivel: "O acesso desta empresa está temporariamente indisponível.",
  limite: "A empresa atingiu o limite de usuários do plano. Solicite um novo convite ao administrador.",
};

export default async function ConvitePage({ searchParams }: Props) {
  const { token, erro } = await searchParams;
  const tokenValido = token && token.length >= 40 && token.length <= 256 ? token : null;
  const convite = tokenValido
    ? await consultarConvite(tokenValido)
    : null;
  const session = convite?.contaExiste ? await auth() : null;
  const emailDaSessao = session?.user?.email?.toLowerCase();
  const podeAceitarContaExistente = emailDaSessao === convite?.email;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f3f6f9] px-4 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/50">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">BalcãoPro</p>
        <h1 className="mt-3 text-2xl font-semibold">Convite de acesso</h1>
        {erro && <p className="mt-5 rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">{erros[erro] ?? "Não foi possível aceitar o convite."}</p>}
        {!convite ? (
          <p className="mt-4 text-sm leading-6 text-slate-600">
            O convite não está mais disponível. Peça ao administrador da empresa para enviar um novo.
          </p>
        ) : !convite.contaAtiva && convite.contaExiste ? (
          <p className="mt-4 text-sm leading-6 text-slate-600">
            A conta {convite.email} não está ativa. Contate o administrador do sistema.
          </p>
        ) : (
          <>
            <p className="mt-4 text-sm leading-6 text-slate-600">
              {convite.nome}, você foi convidado para acessar <strong>{convite.empresa}</strong> com o e-mail {convite.email}.
            </p>
            {convite.contaExiste ? (
              podeAceitarContaExistente ? (
                <form action={aceitarConviteAction} className="mt-6">
                  <input type="hidden" name="token" value={tokenValido ?? ""} />
                  <button className="primary-button w-full" type="submit">Aceitar convite</button>
                </form>
              ) : (
                <Link
                  className="primary-button mt-6 block text-center"
                  href={`/login?callbackUrl=${encodeURIComponent(`/convite?token=${tokenValido}`)}`}
                >
                  Entrar com {convite.email}
                </Link>
              )
            ) : (
              <form action={aceitarConviteAction} className="mt-6 space-y-4">
                <input type="hidden" name="token" value={tokenValido ?? ""} />
                <label className="form-label">
                  Nome
                  <input className="form-input" defaultValue={convite.nome} maxLength={120} minLength={2} name="nome" required />
                </label>
                <label className="form-label">
                  Crie sua senha
                  <input autoComplete="new-password" className="form-input" minLength={12} name="senha" type="password" required />
                </label>
                <p className="text-xs text-slate-500">Use pelo menos 12 caracteres e até 72 bytes.</p>
                <button className="primary-button w-full" type="submit">Criar conta e aceitar</button>
              </form>
            )}
          </>
        )}
      </section>
    </main>
  );
}
