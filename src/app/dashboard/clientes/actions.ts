"use server";

import { Perfil, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clienteSchema } from "@/lib/cliente-validacao";
import { dashboardContext } from "@/lib/dashboard";
import { withTenantRole } from "@/lib/tenant";

const roles = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.ATENDENTE_BALCAO];

export async function salvarCliente(form: FormData) {
  const parsed = clienteSchema.safeParse({
    ...Object.fromEntries(form),
    id: form.get("id") || "",
    ativo: form.has("ativo"),
  });
  if (!parsed.success) redirect("/dashboard/clientes?erro=dados_invalidos");
  const { usuarioId, empresaId } = await dashboardContext();
  const { id, cep, logradouro, numero, complemento, bairro, cidade, uf, ...dados } = parsed.data;
  try {
    await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
      const data = {
        ...dados,
        endereco: { cep, logradouro, numero, complemento, bairro, cidade, uf },
      };
      if (id) {
        const result = await tx.cliente.updateMany({ where: { id, empresaId }, data });
        if (result.count !== 1) throw new Error("Cliente não encontrado.");
      } else {
        await tx.cliente.create({ data: { ...data, empresaId } });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect("/dashboard/clientes?erro=documento_duplicado");
    }
    throw error;
  }
  revalidatePath("/dashboard/clientes");
  revalidatePath("/dashboard");
  redirect("/dashboard/clientes?salvo=1");
}

export async function excluirCliente(form: FormData) {
  const id = z.string().uuid().parse(form.get("id"));
  const { usuarioId, empresaId } = await dashboardContext();
  let removed;
  try {
    removed = await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
      await tx.$queryRaw`SELECT id FROM clientes WHERE id = ${id}::uuid AND empresa_id = ${empresaId}::uuid FOR UPDATE`;
      const cliente = await tx.cliente.findFirst({
        where: { id, empresaId },
        select: { _count: { select: { objetos: true, orcamentos: true, ordensServico: true, vendas: true, lancamentos: true } } },
      });
      if (!cliente) throw new Error("Cliente não encontrado.");
      if (Object.values(cliente._count).some((count) => count > 0)) return false;
      await tx.cliente.deleteMany({ where: { id, empresaId } });
      return true;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") redirect("/dashboard/clientes?erro=em_uso");
    throw error;
  }
  if (!removed) redirect("/dashboard/clientes?erro=em_uso");
  revalidatePath("/dashboard/clientes");
  revalidatePath("/dashboard");
  redirect("/dashboard/clientes?excluido=1");
}
