import { Perfil } from "@prisma/client";
import Image from "next/image";
import { dashboardContext } from "@/lib/dashboard";
import { enderecoEmpresaSchema } from "@/lib/empresa-endereco";
import { withTenant } from "@/lib/tenant";
import { alterarSenha, atualizarEstabelecimento, removerLogo, salvarLogo } from "./actions";
import { ArquivoLogo } from "./arquivo-logo";

type Props = { searchParams: Promise<{ erro?: string; salvo?: string }> };
const erros: Record<string, string> = {
  dados_invalidos: "Confira os dados do estabelecimento informados.",
  senha_invalida: "Confira a confirmação. A nova senha deve ter pelo menos 12 caracteres e no máximo 72 bytes.",
  senha_atual_incorreta: "A senha atual está incorreta.",
  senha_alterada: "A senha já foi alterada em outra sessão. Entre novamente e tente outra vez.",
  logo_invalida: "Selecione uma imagem PNG ou JPEG válida, de até 512 KB.",
};

export default async function EstabelecimentoPage({ searchParams }: Props) {
  const { usuarioId, empresaId } = await dashboardContext();
  const params = await searchParams;
  const { empresa, podeEditar } = await withTenant(usuarioId, empresaId, async (tx) => {
    const membership = await tx.usuarioEmpresa.findFirstOrThrow({
      where: { usuarioId, empresaId, ativo: true }, select: { perfil: true },
    });
    const empresa = await tx.empresa.findFirstOrThrow({
      where: { id: empresaId },
      select: {
        razaoSocial: true, cnpj: true, inscricaoEstadual: true, inscricaoMunicipal: true,
        nomeFantasia: true, telefone: true, whatsapp: true, email: true, endereco: true, logo: true,
      },
    });
    return { empresa, podeEditar: membership.perfil === Perfil.ADMIN_EMPRESA };
  });
  const enderecoResult = enderecoEmpresaSchema.safeParse(empresa.endereco);
  if (empresa.endereco !== null && !enderecoResult.success) {
    throw new Error("O endereço cadastrado da empresa não é válido.");
  }
  const endereco = enderecoResult.success ? enderecoResult.data : null;

  return <div>
    <h1 className="text-2xl font-semibold">Estabelecimento</h1>
    <p className="mt-2 text-sm text-slate-500">Dados da empresa ativa e senha da sua conta.</p>
    {params.salvo && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">{params.salvo === "logo" ? "Logo atualizada." : "Dados do estabelecimento atualizados."}</p>}
    {params.erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">{erros[params.erro] ?? "Não foi possível concluir a operação."}</p>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Dados do estabelecimento</h2>
      <p className="mt-2 text-sm text-slate-500">Razão social, CNPJ e inscrições são alterados somente pelo superadministrador.{!podeEditar && " Apenas o administrador da empresa pode alterar os demais dados."}</p>
      <form action={atualizarEstabelecimento} className="mt-5">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="form-label">Razão social<input className="form-input" value={empresa.razaoSocial} readOnly /></label>
          <label className="form-label">CNPJ<input className="form-input" value={empresa.cnpj} readOnly /></label>
          <label className="form-label">Inscrição estadual<input className="form-input" value={empresa.inscricaoEstadual ?? ""} readOnly /></label>
          <label className="form-label">Inscrição municipal<input className="form-input" value={empresa.inscricaoMunicipal ?? ""} readOnly /></label>
        </div>
        <fieldset disabled={!podeEditar} className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="form-label">Nome fantasia<input className="form-input" name="nomeFantasia" defaultValue={empresa.nomeFantasia} minLength={2} maxLength={120} required /></label>
          <label className="form-label">E-mail de contato<input className="form-input" name="email" type="email" maxLength={254} defaultValue={empresa.email ?? ""} /></label>
          <label className="form-label">Telefone<input className="form-input" name="telefone" maxLength={30} defaultValue={empresa.telefone ?? ""} /></label>
          <label className="form-label">WhatsApp<input className="form-input" name="whatsapp" maxLength={30} defaultValue={empresa.whatsapp ?? ""} /></label>
          <label className="form-label">Logradouro<input className="form-input" name="logradouro" maxLength={500} defaultValue={endereco?.logradouro ?? ""} /></label>
          <label className="form-label">Número<input className="form-input" name="numero" maxLength={500} defaultValue={endereco?.numero ?? ""} /></label>
          <label className="form-label">Complemento<input className="form-input" name="complemento" maxLength={500} defaultValue={endereco?.complemento ?? ""} /></label>
          <label className="form-label">Bairro<input className="form-input" name="bairro" maxLength={500} defaultValue={endereco?.bairro ?? ""} /></label>
          <label className="form-label">Cidade<input className="form-input" name="cidade" maxLength={500} defaultValue={endereco?.cidade ?? ""} /></label>
          <label className="form-label">UF<input className="form-input" name="uf" maxLength={2} defaultValue={endereco?.uf ?? ""} /></label>
          <label className="form-label">CEP<input className="form-input" name="cep" maxLength={30} defaultValue={endereco?.cep ?? ""} /></label>
          {podeEditar && <div className="md:col-span-2"><button className="primary-button">Salvar dados</button></div>}
        </fieldset>
      </form>
    </section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Logo da empresa</h2>
      {empresa.logo && <Image className="mt-4 h-auto max-h-32 w-auto max-w-full object-contain" src="/dashboard/estabelecimento/logo" alt="Logo da empresa" width={256} height={128} unoptimized />}
      {!empresa.logo && <p className="mt-2 text-sm text-slate-500">Nenhuma logo cadastrada.</p>}
      {podeEditar && <>
        <form action={salvarLogo} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="form-label">Selecionar logo (PNG ou JPEG, até 512 KB)
            <ArquivoLogo />
          </label>
          <button className="primary-button" type="submit">Enviar logo</button>
        </form>
        {empresa.logo && <form action={removerLogo} className="mt-3"><button className="text-sm text-rose-700 hover:underline" type="submit">Remover logo</button></form>}
      </>}
    </section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Alterar minha senha</h2>
      <p className="mt-2 text-sm text-slate-500">Após a alteração, será necessário entrar novamente em todas as sessões.</p>
      <form action={alterarSenha} className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="form-label">Senha atual<input className="form-input" name="senhaAtual" type="password" autoComplete="current-password" required /></label>
        <label className="form-label">Nova senha (mínimo 12 caracteres)<input className="form-input" name="novaSenha" type="password" minLength={12} autoComplete="new-password" required /></label>
        <label className="form-label">Confirmar nova senha<input className="form-input" name="confirmacao" type="password" minLength={12} autoComplete="new-password" required /></label>
        <div className="md:col-span-2"><button className="primary-button">Alterar senha</button></div>
      </form>
    </section>
  </div>;
}
