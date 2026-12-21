"use server";

import { hash } from "bcryptjs";
import { auth } from "@/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { aceitarConvite, consultarConvite } from "@/lib/aceitar-convite";

const tokenSchema = z.string().min(40).max(256);
const dadosContaNovaSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  senha: z.string().min(12).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
});

export async function aceitarConviteAction(form: FormData) {
  const token = tokenSchema.safeParse(form.get("token"));
  if (!token.success) redirect("/convite?erro=convite_invalido");
  const estado = await consultarConvite(token.data);
  if (!estado || !estado.contaAtiva && estado.contaExiste) {
    redirect(`/convite?token=${encodeURIComponent(token.data)}&erro=conta_indisponivel`);
  }

  let usuarioId: string | undefined;
  let contaNova: { nome: string; senhaHash: string } | undefined;
  if (estado.contaExiste) {
    const session = await auth();
    if (!session?.user?.id || session.user.email?.toLowerCase() !== estado.email) {
      redirect(`/login?callbackUrl=${encodeURIComponent(`/convite?token=${token.data}`)}`);
    }
    usuarioId = session.user.id;
  } else {
    const dados = dadosContaNovaSchema.safeParse({
      nome: form.get("nome"),
      senha: form.get("senha"),
    });
    if (!dados.success) {
      redirect(`/convite?token=${encodeURIComponent(token.data)}&erro=dados_invalidos`);
    }
    contaNova = {
      nome: dados.data.nome,
      senhaHash: await hash(dados.data.senha, 12),
    };
  }

  const resultado = await aceitarConvite({
    token: token.data,
    usuarioId,
    contaNova,
  });
  if (typeof resultado === "string") {
    redirect(`/convite?token=${encodeURIComponent(token.data)}&erro=${resultado}`);
  }

  const cookieStore = await cookies();
  cookieStore.set("activeEmpresaId", resultado.empresaId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  if (resultado.contaExiste) redirect("/dashboard?convite=aceito");
  redirect("/login?convite=aceito");
}
