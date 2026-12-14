"use server";

import { Perfil, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { withTenantRole } from "@/lib/tenant";
import { veiculoSchema } from "@/lib/veiculo";
import { excluirVeiculoDaEmpresa, salvarVeiculoNaEmpresa } from "@/lib/veiculos";

const roles = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.ATENDENTE_BALCAO];

export async function salvarVeiculo(form: FormData) {
  const parsed = veiculoSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/dashboard/veiculos?erro=dados_invalidos");
  const { usuarioId, empresaId } = await dashboardContext();
  try {
    const result = await withTenantRole(usuarioId, empresaId, roles, (tx) =>
      salvarVeiculoNaEmpresa(tx, empresaId, parsed.data),
    );
    if (result !== "salvo") redirect(`/dashboard/veiculos?erro=${result}`);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect("/dashboard/veiculos?erro=placa_duplicada");
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      redirect("/dashboard/veiculos?erro=cliente_invalido");
    }
    throw error;
  }
  revalidatePath("/dashboard/veiculos");
  revalidatePath("/dashboard/clientes");
  redirect("/dashboard/veiculos?salvo=1");
}

export async function excluirVeiculo(form: FormData) {
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) redirect("/dashboard/veiculos?erro=dados_invalidos");
  const { usuarioId, empresaId } = await dashboardContext();
  try {
    const result = await withTenantRole(usuarioId, empresaId, roles, (tx) =>
      excluirVeiculoDaEmpresa(tx, empresaId, id.data),
    );
    if (result !== "excluido") redirect(`/dashboard/veiculos?erro=${result}`);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      redirect("/dashboard/veiculos?erro=em_uso");
    }
    throw error;
  }
  revalidatePath("/dashboard/veiculos");
  revalidatePath("/dashboard/clientes");
  redirect("/dashboard/veiculos?excluido=1");
}
