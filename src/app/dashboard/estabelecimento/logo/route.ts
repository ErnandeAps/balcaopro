import { auth } from "@/auth";
import { cookies } from "next/headers";
import { getEmpresaSelecionada, SubscriptionBlockedError, TenantAccessError, withTenant } from "@/lib/tenant";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return new Response(null, { status: 401 });
  const cookieStore = await cookies();
  const empresa = await getEmpresaSelecionada(session.user.id, cookieStore.get("activeEmpresaId")?.value);
  if (!empresa) return new Response(null, { status: 404 });

  try {
    const logo = await withTenant(session.user.id, empresa.id, async (tx) => {
      const resultado = await tx.empresa.findFirstOrThrow({ where: { id: empresa.id }, select: { logo: true } });
      return resultado.logo;
    });
    if (!logo) return new Response(null, { status: 404 });
    return new Response(logo, { headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    if (error instanceof TenantAccessError || error instanceof SubscriptionBlockedError) {
      return new Response(null, { status: 403 });
    }
    throw error;
  }
}
