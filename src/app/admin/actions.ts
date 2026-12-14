"use server";

import { Perfil, Prisma, Segmento } from "@prisma/client";
import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { excluirEmpresaSemDados } from "@/lib/admin-empresas";
import { atualizarCartaoGlobal, cartaoGlobalSchema } from "@/lib/cartao-global";
import { camposEnderecoEmpresaSchema } from "@/lib/empresa-endereco";
import { TenantPermissionError, withSuperAdmin } from "@/lib/tenant";

export async function salvarCartaoGlobal(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id || !session.user.isSuperAdmin) redirect("/login");

  const parsed = cartaoGlobalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin?cartao=invalido#cartao-global");

  let autorizado: boolean;
  try {
    autorizado = await withSuperAdmin(session.user.id, (tx) =>
      atualizarCartaoGlobal(tx, session.user.id, parsed.data),
    );
  } catch (error) {
    if (error instanceof TenantPermissionError) redirect("/login");
    throw error;
  }
  if (!autorizado) redirect("/admin?cartao=negado");

  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin");
  redirect("/admin?cartao=salvo#cartao-global");
}

const dadosEmpresaSchema = z.object({
  razaoSocial: z.string().trim().min(2).max(160),
  nomeFantasia: z.string().trim().min(2).max(120),
  cnpj: z.string().transform((value) => value.replace(/\D/g, "")).refine((value) => value.length === 14),
  segmento: z.nativeEnum(Segmento),
  planoId: z.string().uuid(),
  diaVencimento: z.coerce.number().int().min(1).max(28),
});

const empresaSchema = dadosEmpresaSchema.extend({
  responsavel: z.string().trim().min(2).max(120),
  email: z.string().trim().email().transform((email) => email.toLowerCase()),
  senha: z.string().min(12).refine((password) => Buffer.byteLength(password, "utf8") <= 72),
  telefone: z.string().trim().max(30).optional(),
  whatsapp: z.string().trim().max(30),
  inscricaoEstadual: z.string().trim().max(30),
  inscricaoMunicipal: z.string().trim().max(30),
  ...camposEnderecoEmpresaSchema.shape,
});

export async function createEmpresa(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id || !session.user.isSuperAdmin) redirect("/login");

  const parsed = empresaSchema.safeParse({
    razaoSocial: formData.get("razaoSocial"),
    nomeFantasia: formData.get("nomeFantasia"),
    cnpj: formData.get("cnpj"),
    segmento: formData.get("segmento"),
    planoId: formData.get("planoId"),
    diaVencimento: formData.get("diaVencimento"),
    responsavel: formData.get("responsavel"),
    email: formData.get("email"),
    senha: formData.get("senha"),
    telefone: formData.get("telefone") || undefined,
    whatsapp: formData.get("whatsapp"),
    inscricaoEstadual: formData.get("inscricaoEstadual"),
    inscricaoMunicipal: formData.get("inscricaoMunicipal"),
    logradouro: formData.get("logradouro"),
    numero: formData.get("numero"),
    complemento: formData.get("complemento"),
    bairro: formData.get("bairro"),
    cidade: formData.get("cidade"),
    uf: formData.get("uf"),
    cep: formData.get("cep"),
  });
  if (!parsed.success) redirect("/admin?erro=dados_invalidos");

  const senhaHash = await hash(parsed.data.senha, 12);
  try {
    await withSuperAdmin(session.user.id, async (tx) => {
      const plano = await tx.planoAssinatura.findFirst({
        where: { id: parsed.data.planoId, ativo: true },
        select: { id: true },
      });
      if (!plano) redirect("/admin?erro=plano_invalido");

      const existingUser = await tx.user.findUnique({
        where: { email: parsed.data.email },
        select: { id: true },
      });
      if (existingUser) redirect("/admin?erro=email_existente");

      const empresa = await tx.empresa.create({
        data: {
          planoId: plano.id,
          razaoSocial: parsed.data.razaoSocial,
          nomeFantasia: parsed.data.nomeFantasia,
          cnpj: parsed.data.cnpj,
          inscricaoEstadual: parsed.data.inscricaoEstadual || null,
          inscricaoMunicipal: parsed.data.inscricaoMunicipal || null,
          segmento: parsed.data.segmento,
          telefone: parsed.data.telefone || null,
          whatsapp: parsed.data.whatsapp || null,
          endereco: {
            logradouro: parsed.data.logradouro, numero: parsed.data.numero, complemento: parsed.data.complemento,
            bairro: parsed.data.bairro, cidade: parsed.data.cidade, uf: parsed.data.uf, cep: parsed.data.cep,
          },
          email: parsed.data.email,
          diaVencimento: parsed.data.diaVencimento,
        },
        select: { id: true },
      });
      const usuario = await tx.user.create({
        data: {
          name: parsed.data.responsavel,
          email: parsed.data.email,
          passwordHash: senhaHash,
          isSuperAdmin: false,
          ativo: true,
        },
        select: { id: true },
      });
      await tx.usuarioEmpresa.create({
        data: {
          usuarioId: usuario.id,
          empresaId: empresa.id,
          perfil: Perfil.ADMIN_EMPRESA,
          ativo: true,
        },
      });
    });
  } catch (error) {
    if (error instanceof TenantPermissionError) redirect("/login");
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") redirect("/admin?erro=duplicado");
    throw error;
  }

  revalidatePath("/admin");
  redirect("/admin?criado=1");
}

export async function editarEmpresa(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id || !session.user.isSuperAdmin) redirect("/login");

  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) redirect("/admin?erro=dados_invalidos");
  const editUrl = `/admin?editar=${id.data}`;
  const parsed = dadosEmpresaSchema.extend({
    telefone: z.string().trim().max(30),
    whatsapp: z.string().trim().max(30),
    inscricaoEstadual: z.string().trim().max(30),
    inscricaoMunicipal: z.string().trim().max(30),
    ...camposEnderecoEmpresaSchema.shape,
    email: z.union([z.literal(""), z.string().trim().email().transform((value) => value.toLowerCase())]),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${editUrl}&erro=dados_invalidos`);

  try {
    const result = await withSuperAdmin(session.user.id, async (tx) => {
      const empresa = await tx.empresa.findUnique({ where: { id: id.data }, select: { planoId: true, endereco: true } });
      if (!empresa) return "nao_encontrada";
      if (empresa.planoId !== parsed.data.planoId) {
        const plano = await tx.planoAssinatura.findFirst({
          where: { id: parsed.data.planoId, ativo: true }, select: { id: true },
        });
        if (!plano) return "plano_invalido";
      }
      const { telefone, whatsapp, inscricaoEstadual, inscricaoMunicipal, email, logradouro, numero, complemento, bairro, cidade, uf, cep, ...dados } = parsed.data;
      const enderecoAnterior = empresa.endereco;
      if (enderecoAnterior !== null && (typeof enderecoAnterior !== "object" || Array.isArray(enderecoAnterior))) {
        throw new Error("O endereço cadastrado da empresa não é um objeto válido.");
      }
      await tx.empresa.update({
        where: { id: id.data },
        data: {
          ...dados, telefone: telefone || null, whatsapp: whatsapp || null,
          inscricaoEstadual: inscricaoEstadual || null, inscricaoMunicipal: inscricaoMunicipal || null, email: email || null,
          endereco: { ...enderecoAnterior, logradouro, numero, complemento, bairro, cidade, uf, cep },
        },
      });
      return "salva";
    });
    if (result !== "salva") redirect(`${editUrl}&erro=${result}`);
  } catch (error) {
    if (error instanceof TenantPermissionError) redirect("/login");
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") redirect(`${editUrl}&erro=duplicado`);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") redirect("/admin?erro=nao_encontrada");
    throw error;
  }
  revalidatePath("/admin");
  redirect("/admin?salvo=1");
}

export async function excluirEmpresa(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id || !session.user.isSuperAdmin) redirect("/login");
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) redirect("/admin?erro=dados_invalidos");

  let result;
  try {
    result = await withSuperAdmin(session.user.id, (tx) => excluirEmpresaSemDados(tx, id.data));
  } catch (error) {
    if (error instanceof TenantPermissionError) redirect("/login");
    throw error;
  }
  if (result !== "excluida") redirect(`/admin?erro=${result}`);
  revalidatePath("/admin");
  redirect("/admin?excluido=1");
}

export async function alterarBloqueioEmpresa(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id || !session.user.isSuperAdmin) redirect("/login");
  const parsed = z.object({
    id: z.string().uuid(),
    acao: z.enum(["bloquear", "desbloquear"]),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin?erro=dados_invalidos");

  const bloqueado = parsed.data.acao === "bloquear";
  try {
    const result = await withSuperAdmin(session.user.id, (tx) =>
      tx.empresa.updateMany({
        where: { id: parsed.data.id, acessoBloqueado: !bloqueado },
        data: { acessoBloqueado: bloqueado },
      }),
    );
    if (result.count !== 1) redirect("/admin?erro=bloqueio_desatualizado");
  } catch (error) {
    if (error instanceof TenantPermissionError) redirect("/login");
    throw error;
  }
  revalidatePath("/admin");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/assinatura-bloqueada");
  redirect(`/admin?acesso=${bloqueado ? "bloqueado" : "desbloqueado"}`);
}
