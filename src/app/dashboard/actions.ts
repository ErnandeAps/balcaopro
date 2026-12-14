"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import {
  getUserEmpresas,
  TenantAccessError,
} from "@/lib/tenant";

export async function switchEmpresa(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const empresaId = z.string().uuid().safeParse(formData.get("empresaId"));
  if (!empresaId.success) redirect("/dashboard?erro=empresa_invalida");

  let empresas;
  try {
    empresas = await getUserEmpresas(session.user.id);
  } catch (error) {
    if (error instanceof TenantAccessError) redirect("/login");
    throw error;
  }
  if (!empresas.some(({ empresa }) => empresa.id === empresaId.data)) {
    redirect("/dashboard?erro=empresa_invalida");
  }

  const cookieStore = await cookies();
  cookieStore.set("activeEmpresaId", empresaId.data, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard");
}

