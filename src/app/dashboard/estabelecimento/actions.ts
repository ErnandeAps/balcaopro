"use server";

import { Perfil } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dashboardContext } from "@/lib/dashboard";
import { dadosEstabelecimentoSchema, salvarEstabelecimento, senhaPropriaSchema, trocarSenhaPropria } from "@/lib/estabelecimento";
import { prepararLogo } from "@/lib/logo-empresa";
import { withTenant, withTenantRole } from "@/lib/tenant";

const pagina = "/dashboard/estabelecimento";

export async function atualizarEstabelecimento(form: FormData) {
  const { usuarioId, empresaId } = await dashboardContext();
  const parsed = dadosEstabelecimentoSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(`${pagina}?erro=dados_invalidos`);
  await withTenantRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA], (tx) =>
    salvarEstabelecimento(tx, empresaId, parsed.data));
  revalidatePath("/dashboard", "layout");
  redirect(`${pagina}?salvo=1`);
}

export async function alterarSenha(form: FormData) {
  const { usuarioId, empresaId } = await dashboardContext();
  const parsed = senhaPropriaSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(`${pagina}?erro=senha_invalida`);
  const resultado = await withTenant(usuarioId, empresaId, (tx) => trocarSenhaPropria(tx, usuarioId, parsed.data));
  if (resultado !== "salva") redirect(`${pagina}?erro=${resultado}`);
  redirect("/login?senha_alterada=1");
}

export async function salvarLogo(form: FormData) {
  const { usuarioId, empresaId } = await dashboardContext();
  const arquivo = form.get("logo");
  if (!(arquivo instanceof File)) redirect(`${pagina}?erro=logo_invalida`);
  const resultado = await withTenantRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA], async (tx) => {
    const logo = await prepararLogo(arquivo);
    if (!logo) return false;
    await tx.empresa.update({ where: { id: empresaId }, data: { logo } });
    return true;
  });
  if (!resultado) redirect(`${pagina}?erro=logo_invalida`);
  revalidatePath(pagina);
  redirect(`${pagina}?salvo=logo`);
}

export async function removerLogo() {
  const { usuarioId, empresaId } = await dashboardContext();
  await withTenantRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA], (tx) =>
    tx.empresa.update({ where: { id: empresaId }, data: { logo: null } }));
  revalidatePath(pagina);
  redirect(`${pagina}?salvo=logo`);
}
