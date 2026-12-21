"use server";

import { Perfil } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { despacharConviteEmpresa } from "@/lib/convites-empresa";
import { dashboardContext } from "@/lib/dashboard";
import { ConviteEmailError } from "@/lib/email-convite";
import { withTenantRole } from "@/lib/tenant";

const schema = z.object({
  nome: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
});

export async function criarTecnico(form: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/dashboard/tecnicos?erro=dados_invalidos");
  const { usuarioId, empresaId, segmento } = await dashboardContext();
  if (segmento === "AUTO_PECAS_OFICINA") redirect("/dashboard");
  let result: string;
  try {
    result = (await despacharConviteEmpresa({
      empresaId,
      gestorId: usuarioId,
      nome: parsed.data.nome,
      email: parsed.data.email,
      perfil: Perfil.TECNICO_MECANICO,
    })).status;
  } catch (error) {
    if (error instanceof ConviteEmailError) redirect("/dashboard/tecnicos?erro=email_nao_enviado");
    throw error;
  }
  if (result !== "salvo") redirect(`/dashboard/tecnicos?erro=${result}`);
  revalidatePath("/dashboard/tecnicos");
  revalidatePath("/dashboard/ordens/cadastro");
  redirect("/dashboard/tecnicos?salvo=1");
}

export async function alterarAcessoTecnico(form: FormData) {
  const parsed = z.object({ id: z.string().uuid(), acao: z.enum(["ativar", "desativar"]) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/dashboard/tecnicos?erro=dados_invalidos");
  const { usuarioId, empresaId, segmento } = await dashboardContext();
  if (segmento === "AUTO_PECAS_OFICINA") redirect("/dashboard");
  const result = await withTenantRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA], async (tx) => {
    await tx.$queryRaw`SELECT id FROM empresas WHERE id = ${empresaId}::uuid FOR UPDATE`;
    const membership = await tx.usuarioEmpresa.findFirst({ where: { id: parsed.data.id, empresaId, perfil: Perfil.TECNICO_MECANICO }, select: { ativo: true, usuario: { select: { ativo: true } } } });
    if (!membership) return "nao_encontrado";
    const ativo = parsed.data.acao === "ativar";
    if (ativo && !membership.usuario.ativo) return "usuario_inativo";
    if (ativo && !membership.ativo) {
      const empresa = await tx.empresa.findFirstOrThrow({ where: { id: empresaId }, select: { plano: { select: { limiteUsuarios: true } } } });
      const total = await tx.usuarioEmpresa.count({ where: { empresaId, ativo: true } });
      if (total >= empresa.plano.limiteUsuarios) return "limite";
    }
    await tx.usuarioEmpresa.updateMany({ where: { id: parsed.data.id, empresaId, perfil: Perfil.TECNICO_MECANICO }, data: { ativo } });
    return "salvo";
  });
  if (result !== "salvo") redirect(`/dashboard/tecnicos?erro=${result}`);
  revalidatePath("/dashboard/tecnicos");
  revalidatePath("/dashboard/ordens/cadastro");
  redirect("/dashboard/tecnicos?salvo=1");
}
