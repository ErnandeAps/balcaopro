"use server";

import { Perfil, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { withTenantRole } from "@/lib/tenant";

const schema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]),
  descricao: z.string().trim().min(2).max(160),
  marca: z.string().trim().min(1).max(100),
  modelo: z.string().trim().min(1).max(120),
  ativo: z.boolean(),
});

export async function salvarEquipamento(form: FormData) {
  const parsed = schema.safeParse({ ...Object.fromEntries(form), id: form.get("id") || "", ativo: form.has("ativo") });
  if (!parsed.success) redirect("/dashboard/equipamentos?erro=dados_invalidos");
  const { usuarioId, empresaId, segmento } = await dashboardContext();
  if (segmento === "AUTO_PECAS_OFICINA") redirect("/dashboard");
  const { id, ...data } = parsed.data;
  try {
    await withTenantRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.ATENDENTE_BALCAO], async (tx) => {
      if (id) {
        const result = await tx.equipamentoCatalogo.updateMany({ where: { id, empresaId }, data });
        if (result.count !== 1) throw new Error("Equipamento não encontrado.");
      } else {
        await tx.equipamentoCatalogo.create({ data: { ...data, empresaId } });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") redirect("/dashboard/equipamentos?erro=duplicado");
    throw error;
  }
  revalidatePath("/dashboard/equipamentos");
  revalidatePath("/dashboard/ordens/cadastro");
  redirect("/dashboard/equipamentos?salvo=1");
}

export async function excluirEquipamento(form: FormData) {
  const id = z.string().uuid().parse(form.get("id"));
  const { usuarioId, empresaId, segmento } = await dashboardContext();
  if (segmento === "AUTO_PECAS_OFICINA") redirect("/dashboard");
  await withTenantRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.ATENDENTE_BALCAO], async (tx) => {
    const result = await tx.equipamentoCatalogo.deleteMany({ where: { id, empresaId } });
    if (result.count !== 1) throw new Error("Equipamento não encontrado.");
  });
  revalidatePath("/dashboard/equipamentos");
  revalidatePath("/dashboard/ordens/cadastro");
  redirect("/dashboard/equipamentos?excluido=1");
}
