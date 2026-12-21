"use server";

import { Perfil } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { despacharConviteEmpresa } from "@/lib/convites-empresa";
import { dashboardContext } from "@/lib/dashboard";
import { ConviteEmailError } from "@/lib/email-convite";
import { withTenantRole } from "@/lib/tenant";
import { atualizarUsuarioEmpresa } from "@/lib/usuarios-empresa";

const pagina = "/dashboard/usuarios";
const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const perfil = z.nativeEnum(Perfil);

function atualizarPaginas() {
  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/usuarios");
  revalidatePath("/dashboard/tecnicos");
  revalidatePath("/dashboard/ordens/cadastro");
}

export async function criarUsuario(form: FormData) {
  const dados = z.object({
    nome: z.string().trim().min(2).max(120),
    email,
    perfil,
  }).safeParse(Object.fromEntries(form));
  if (!dados.success) redirect(`${pagina}?erro=dados_invalidos`);
  const { usuarioId, empresaId } = await dashboardContext();
  let resultado: string;
  try {
    resultado = (await despacharConviteEmpresa({
      empresaId,
      gestorId: usuarioId,
      ...dados.data,
    })).status;
  } catch (error) {
    if (error instanceof ConviteEmailError) redirect(`${pagina}?erro=email_nao_enviado`);
    throw error;
  }
  if (resultado !== "salvo") redirect(`${pagina}?erro=${resultado}`);
  atualizarPaginas();
  redirect(`${pagina}?salvo=1`);
}

export async function alterarUsuario(form: FormData) {
  const dados = z.object({ id: z.string().uuid(), perfil, ativo: z.enum(["true", "false"]) }).safeParse(Object.fromEntries(form));
  if (!dados.success) redirect(`${pagina}?erro=dados_invalidos`);
  const { usuarioId, empresaId } = await dashboardContext();
  const resultado = await withTenantRole(usuarioId, empresaId, [Perfil.ADMIN_EMPRESA], (tx) =>
    atualizarUsuarioEmpresa(tx, empresaId, usuarioId, dados.data.id, dados.data.perfil, dados.data.ativo === "true"));
  if (resultado !== "salvo") redirect(`${pagina}?erro=${resultado}`);
  atualizarPaginas();
  redirect(`${pagina}?salvo=1`);
}
