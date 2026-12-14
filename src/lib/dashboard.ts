import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { acessoEmpresaBloqueado } from "@/lib/acesso-empresa";
import { getEmpresaSelecionada } from "@/lib/tenant";

export async function dashboardContext() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const cookieStore = await cookies();
  const empresa = await getEmpresaSelecionada(
    session.user.id,
    cookieStore.get("activeEmpresaId")?.value,
  );
  if (!empresa) redirect("/dashboard");
  if (acessoEmpresaBloqueado(empresa)) redirect("/assinatura-bloqueada");
  return { usuarioId: session.user.id, empresaId: empresa.id, segmento: empresa.segmento };
}
