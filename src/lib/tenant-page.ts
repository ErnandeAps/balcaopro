import type { Perfil, Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { TenantPermissionError, withTenantRole } from "@/lib/tenant";

export async function withTenantPageRole<T>(
  usuarioId: string,
  empresaId: string,
  perfis: Perfil[],
  callback: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await withTenantRole(usuarioId, empresaId, perfis, callback);
  } catch (error) {
    if (error instanceof TenantPermissionError) redirect("/dashboard");
    throw error;
  }
}
