import { Perfil } from "@prisma/client";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import {
  getEmpresaSelecionada,
  SubscriptionBlockedError,
  TenantAccessError,
  TenantPermissionError,
  withTenantRole,
} from "@/lib/tenant";

export async function autorizarConsulta() {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ erro: "Não autenticado." }, { status: 401 });
  const cookieStore = await cookies();
  const empresa = await getEmpresaSelecionada(session.user.id, cookieStore.get("activeEmpresaId")?.value);
  if (!empresa) return Response.json({ erro: "Empresa não selecionada." }, { status: 403 });
  try {
    await withTenantRole(session.user.id, empresa.id, [
      Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.ATENDENTE_BALCAO,
    ], async () => undefined);
  } catch (error) {
    if (error instanceof SubscriptionBlockedError || error instanceof TenantAccessError || error instanceof TenantPermissionError) {
      return Response.json({ erro: "Acesso não autorizado." }, { status: 403 });
    }
    throw error;
  }
  return null;
}
