"use server";

import { Perfil, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { money, optionalText, quantity } from "@/lib/formats";
import { withTenantRole } from "@/lib/tenant";

const roles = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.ATENDENTE_BALCAO];
const idSchema = z.union([z.literal(""), z.string().uuid()]);
const pieceSchema = z.object({
  id: idSchema,
  codigoSku: z.string().trim().min(1).max(100),
  nome: z.string().trim().min(2).max(160),
  codigoFabricante: optionalText,
  codigoBarrasEan: optionalText,
  marcaPeca: optionalText,
  aplicacao: optionalText,
  localizacaoFisica: optionalText,
  unidade: z.enum(["UN", "JG", "KT", "LT", "MT"]),
  precoCusto: money,
  margemLucro: z.string().regex(/^\d{1,5}([.,]\d{1,2})?$/).transform((v) => v.replace(",", ".")),
  precoVenda: money,
  estoqueMinimo: quantity,
  estoqueInicial: quantity,
  ativo: z.boolean(),
});
const serviceSchema = z.object({
  id: idSchema,
  codigo: z.string().trim().min(1).max(100),
  nome: z.string().trim().min(2).max(160),
  descricao: optionalText,
  valorPadrao: money,
  tempoEstimadoMin: z.coerce.number().int().min(0).max(100000),
  garantiaDias: z.coerce.number().int().min(0).max(36500),
  ativo: z.boolean(),
});

export async function salvarPeca(form: FormData) {
  const parsed = pieceSchema.safeParse({
    ...Object.fromEntries(form), id: form.get("id") || "",
    estoqueInicial: form.get("estoqueInicial") || "0", ativo: form.has("ativo"),
  });
  if (!parsed.success) redirect("/dashboard/pecas?erro=dados_invalidos");
  const { usuarioId, empresaId } = await dashboardContext();
  const { id, aplicacao, estoqueInicial, ...campos } = parsed.data;
  const data = { ...campos, aplicacaoVeiculosModelos: aplicacao ? [aplicacao] : Prisma.DbNull };
  try {
    await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
      if (id) {
        const result = await tx.pecaProduto.updateMany({ where: { id, empresaId }, data });
        if (result.count !== 1) throw new Error("Produto não encontrado.");
      } else {
        await tx.pecaProduto.create({ data: { ...data, empresaId, estoqueAtual: estoqueInicial } });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") redirect("/dashboard/pecas?erro=duplicado");
    throw error;
  }
  revalidatePath("/dashboard/pecas");
  redirect("/dashboard/pecas?salvo=1");
}

export async function excluirPeca(form: FormData) {
  const id = z.string().uuid().parse(form.get("id"));
  const { usuarioId, empresaId } = await dashboardContext();
  try {
    await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
      const result = await tx.pecaProduto.deleteMany({ where: { id, empresaId } });
      if (result.count !== 1) throw new Error("Produto não encontrado.");
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") redirect("/dashboard/pecas?erro=em_uso");
    throw error;
  }
  revalidatePath("/dashboard/pecas");
  redirect("/dashboard/pecas?excluido=1");
}

export async function salvarServico(form: FormData) {
  const parsed = serviceSchema.safeParse({
    ...Object.fromEntries(form), id: form.get("id") || "", ativo: form.has("ativo"),
  });
  if (!parsed.success) redirect("/dashboard/servicos?erro=dados_invalidos");
  const { usuarioId, empresaId } = await dashboardContext();
  const { id, ...data } = parsed.data;
  try {
    await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
      if (id) {
        const result = await tx.servicoCatalogo.updateMany({ where: { id, empresaId }, data });
        if (result.count !== 1) throw new Error("Serviço não encontrado.");
      } else {
        await tx.servicoCatalogo.create({ data: { ...data, empresaId } });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") redirect("/dashboard/servicos?erro=duplicado");
    throw error;
  }
  revalidatePath("/dashboard/servicos");
  redirect("/dashboard/servicos?salvo=1");
}

export async function excluirServico(form: FormData) {
  const id = z.string().uuid().parse(form.get("id"));
  const { usuarioId, empresaId } = await dashboardContext();
  try {
    await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
      const result = await tx.servicoCatalogo.deleteMany({ where: { id, empresaId } });
      if (result.count !== 1) throw new Error("Serviço não encontrado.");
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") redirect("/dashboard/servicos?erro=em_uso");
    throw error;
  }
  revalidatePath("/dashboard/servicos");
  redirect("/dashboard/servicos?excluido=1");
}
