"use server";

import { Perfil, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { documentosOsSchema, salvarDocumentos } from "@/lib/documentos-os";
import { itemOsSchema, ordemSchema, statusOsSchema } from "@/lib/ordem-validacao";
import { money } from "@/lib/formats";
import { adicionarItemOs, atualizarDescontoOs, mudarStatusOs, removerItemOs, salvarOrdem } from "@/lib/ordens";
import { withTenantRole } from "@/lib/tenant";

const roles = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.ATENDENTE_BALCAO];

function atualizar() {
  for (const path of ["/dashboard", "/dashboard/ordens", "/dashboard/pecas", "/dashboard/financeiro", "/dashboard/financeiro/contasareceber", "/dashboard/financeiro/fluxodecaixa"]) revalidatePath(path);
}
function pagina(id: string | null, erro?: string) {
  const params = new URLSearchParams();
  if (id) params.set("id", id);
  if (erro) params.set("erro", erro);
  return `/dashboard/ordens/cadastro?${params}`;
}

export async function salvarDadosOs(form: FormData) {
  const parsed = ordemSchema.safeParse(Object.fromEntries(form));
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!parsed.success) redirect(pagina(id.success ? id.data : null, "dados_invalidos"));
  const { usuarioId, empresaId } = await dashboardContext();
  const result = await withTenantRole(usuarioId, empresaId, roles, (tx) => salvarOrdem(tx, empresaId, parsed.data));
  if ("erro" in result) redirect(pagina(id.success ? id.data : null, result.erro));
  atualizar();
  redirect(`${pagina(result.id)}&salvo=1`);
}

export async function salvarDescontoOs(form: FormData) {
  const parsed = z.object({ osId: z.string().uuid(), desconto: money }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(pagina(z.string().uuid().safeParse(form.get("osId")).data ?? null, "dados_invalidos"));
  const { usuarioId, empresaId } = await dashboardContext();
  const result = await withTenantRole(usuarioId, empresaId, roles, (tx) =>
    atualizarDescontoOs(tx, empresaId, parsed.data.osId, parsed.data.desconto));
  if (result !== "salvo") redirect(pagina(parsed.data.osId, result));
  atualizar();
  redirect(`${pagina(parsed.data.osId)}&salvo=1`);
}

export async function salvarDocumentosOs(form: FormData) {
  const id = z.string().uuid().safeParse(form.get("id"));
  const parsed = documentosOsSchema.safeParse(Object.fromEntries(form));
  if (!id.success || !parsed.success) redirect(pagina(id.success ? id.data : null, "dados_invalidos"));
  const { usuarioId, empresaId } = await dashboardContext();
  const result = await withTenantRole(usuarioId, empresaId, roles, (tx) => salvarDocumentos(tx, empresaId, id.data, parsed.data));
  if (result !== "salvo") redirect(pagina(id.data, result));
  revalidatePath("/dashboard/ordens/cadastro");
  redirect(`${pagina(id.data)}&salvo=1`);
}

export async function incluirItemOs(form: FormData) {
  const id = z.string().uuid().safeParse(form.get("osId"));
  const parsed = itemOsSchema.safeParse(Object.fromEntries(form));
  if (!id.success || !parsed.success) redirect(pagina(id.success ? id.data : null, "dados_invalidos"));
  const { usuarioId, empresaId } = await dashboardContext();
  const result = await withTenantRole(usuarioId, empresaId, roles, (tx) => adicionarItemOs(tx, empresaId, parsed.data));
  if (result !== "salvo") redirect(pagina(id.data, result));
  atualizar();
  redirect(`${pagina(id.data)}&salvo=1`);
}

export async function excluirItemOs(form: FormData) {
  const parsed = z.object({ osId: z.string().uuid(), itemId: z.string().uuid() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(pagina(null, "dados_invalidos"));
  const { usuarioId, empresaId } = await dashboardContext();
  const result = await withTenantRole(usuarioId, empresaId, roles, (tx) => removerItemOs(tx, empresaId, parsed.data.osId, parsed.data.itemId));
  if (result !== "salvo") redirect(pagina(parsed.data.osId, result));
  atualizar();
  redirect(`${pagina(parsed.data.osId)}&salvo=1`);
}

export async function alterarStatusOs(form: FormData) {
  const id = z.string().uuid().safeParse(form.get("osId"));
  const parsed = statusOsSchema.safeParse({
    ...Object.fromEntries(form),
    categoriaId: form.get("categoriaId") || "", contaId: form.get("contaId") || "", dataVencimento: form.get("dataVencimento") || "",
  });
  if (!id.success || !parsed.success) redirect(pagina(id.success ? id.data : null, "dados_invalidos"));
  const { usuarioId, empresaId } = await dashboardContext();
  try {
    const result = await withTenantRole(usuarioId, empresaId, roles, (tx) => mudarStatusOs(tx, empresaId, parsed.data));
    if (result !== "salvo") redirect(pagina(id.data, result));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") redirect(pagina(id.data, "cobranca_existente"));
    throw error;
  }
  atualizar();
  redirect(`${pagina(id.data)}&salvo=1`);
}
