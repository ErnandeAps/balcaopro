"use server";

import { Perfil, Prisma, TipoCategoriaFinanceira, TipoLancamento } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { dateValue, money, optionalText } from "@/lib/formats";
import { saldoPendente, valorBaixaValido } from "@/lib/financeiro";
import { withTenantRole } from "@/lib/tenant";

const roles = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.FINANCEIRO];
const id = z.string().uuid();
const emptyId = z.union([z.literal(""), id]);
const texto = z.string().trim().min(2).max(160);
const paths = ["/dashboard/financeiro", "/dashboard/financeiro/fluxodecaixa", "/dashboard/financeiro/planodecontas", "/dashboard/financeiro/contasapagar", "/dashboard/financeiro/contasareceber"];

function refresh() {
  for (const path of paths) revalidatePath(path);
  revalidatePath("/dashboard");
}

export async function salvarCategoria(form: FormData) {
  const parsed = z.object({ id: emptyId, nome: texto, tipo: z.nativeEnum(TipoCategoriaFinanceira) }).safeParse({
    ...Object.fromEntries(form), id: form.get("id") || "",
  });
  if (!parsed.success) redirect("/dashboard/financeiro/planodecontas?erro=dados_invalidos");
  const { usuarioId, empresaId } = await dashboardContext();
  const { id: categoriaId, ...data } = parsed.data;
  try {
    await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
      if (categoriaId) {
        await tx.$queryRaw`SELECT id FROM categorias_financeiras WHERE id = ${categoriaId}::uuid AND empresa_id = ${empresaId}::uuid FOR UPDATE`;
        const existing = await tx.categoriaFinanceira.findFirst({
          where: { id: categoriaId, empresaId }, select: { tipo: true, _count: { select: { lancamentos: true } } },
        });
        if (!existing) throw new Error("Categoria não encontrada.");
        if (existing._count.lancamentos && existing.tipo !== data.tipo) redirect("/dashboard/financeiro/planodecontas?erro=em_uso");
        await tx.categoriaFinanceira.updateMany({ where: { id: categoriaId, empresaId }, data });
      } else {
        await tx.categoriaFinanceira.create({ data: { ...data, empresaId } });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") redirect("/dashboard/financeiro/planodecontas?erro=duplicado");
    throw error;
  }
  refresh();
  redirect("/dashboard/financeiro/planodecontas?salvo=1");
}

export async function excluirCategoria(form: FormData) {
  const categoriaId = id.parse(form.get("id"));
  const { usuarioId, empresaId } = await dashboardContext();
  try {
    await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
      const deleted = await tx.categoriaFinanceira.deleteMany({ where: { id: categoriaId, empresaId } });
      if (!deleted.count) throw new Error("Categoria não encontrada.");
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") redirect("/dashboard/financeiro/planodecontas?erro=em_uso");
    throw error;
  }
  refresh();
  redirect("/dashboard/financeiro/planodecontas?excluido=1");
}

export async function salvarConta(form: FormData) {
  const signedMoney = z.string().trim().regex(/^-?\d{1,8}([.,]\d{1,2})?$/).transform((v) => v.replace(",", "."));
  const parsed = z.object({ id: emptyId, nome: texto, saldoInicial: signedMoney }).safeParse({
    ...Object.fromEntries(form), id: form.get("id") || "",
  });
  if (!parsed.success) redirect("/dashboard/financeiro/fluxodecaixa?erro=dados_invalidos");
  const { usuarioId, empresaId } = await dashboardContext();
  const { id: contaId, ...data } = parsed.data;
  try {
    await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
      if (contaId) {
        const result = await tx.contaFinanceira.updateMany({ where: { id: contaId, empresaId }, data: { nome: data.nome } });
        if (!result.count) throw new Error("Conta não encontrada.");
      } else {
        await tx.contaFinanceira.create({ data: { ...data, empresaId } });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") redirect("/dashboard/financeiro/fluxodecaixa?erro=duplicado");
    throw error;
  }
  refresh();
  redirect("/dashboard/financeiro/fluxodecaixa?salvo=1");
}

const launchSchema = z.object({
  tipo: z.nativeEnum(TipoLancamento), descricao: texto,
  valor: money.refine((v) => new Prisma.Decimal(v).gt(0)),
  dataVencimento: dateValue, categoriaId: id, contaId: id,
  clienteId: z.union([z.literal(""), id]), formaPagamento: optionalText,
});

export async function criarLancamento(form: FormData) {
  const parsed = launchSchema.safeParse({ ...Object.fromEntries(form), clienteId: form.get("clienteId") || "" });
  const type = form.get("tipo") === "PAGAR" ? "contasapagar" : "contasareceber";
  if (!parsed.success) redirect(`/dashboard/financeiro/${type}?erro=dados_invalidos`);
  const { usuarioId, empresaId } = await dashboardContext();
  await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
    await tx.$queryRaw`SELECT id FROM categorias_financeiras WHERE id = ${parsed.data.categoriaId}::uuid AND empresa_id = ${empresaId}::uuid FOR UPDATE`;
    const [categoria, conta, cliente] = await Promise.all([
      tx.categoriaFinanceira.findFirst({ where: { id: parsed.data.categoriaId, empresaId, tipo: parsed.data.tipo === "PAGAR" ? "DESPESA" : "RECEITA" }, select: { id: true } }),
      tx.contaFinanceira.findFirst({ where: { id: parsed.data.contaId, empresaId }, select: { id: true } }),
      parsed.data.clienteId ? tx.cliente.findFirst({ where: { id: parsed.data.clienteId, empresaId, ativo: true }, select: { id: true } }) : Promise.resolve(null),
    ]);
    if (!categoria || !conta || (parsed.data.clienteId && !cliente)) throw new Error("Categoria, conta ou cliente inválido.");
    await tx.lancamentoFinanceiro.create({ data: {
      ...parsed.data, empresaId, clienteId: parsed.data.clienteId || null,
    } });
  });
  refresh();
  redirect(`/dashboard/financeiro/${type}?salvo=1`);
}

export async function editarLancamento(form: FormData) {
  const parsed = launchSchema.extend({ id }).safeParse({ ...Object.fromEntries(form), clienteId: form.get("clienteId") || "" });
  const type = form.get("tipo") === "PAGAR" ? "contasapagar" : "contasareceber";
  if (!parsed.success) redirect(`/dashboard/financeiro/${type}?erro=dados_invalidos`);
  const { usuarioId, empresaId } = await dashboardContext();
  const updated = await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
    await tx.$queryRaw`SELECT id FROM lancamentos_financeiros WHERE id = ${parsed.data.id}::uuid AND empresa_id = ${empresaId}::uuid FOR UPDATE`;
    const lancamento = await tx.lancamentoFinanceiro.findFirst({
      where: { id: parsed.data.id, empresaId, tipo: parsed.data.tipo },
      select: { status: true, _count: { select: { pagamentos: true } } },
    });
    if (!lancamento) throw new Error("Lançamento não encontrado.");
    if (lancamento.status === "CANCELADO" || lancamento.status === "PAGO" || lancamento._count.pagamentos) return false;
    await tx.$queryRaw`SELECT id FROM categorias_financeiras WHERE id = ${parsed.data.categoriaId}::uuid AND empresa_id = ${empresaId}::uuid FOR UPDATE`;
    const [categoria, conta, cliente] = await Promise.all([
      tx.categoriaFinanceira.findFirst({ where: { id: parsed.data.categoriaId, empresaId, tipo: parsed.data.tipo === "PAGAR" ? "DESPESA" : "RECEITA" }, select: { id: true } }),
      tx.contaFinanceira.findFirst({ where: { id: parsed.data.contaId, empresaId }, select: { id: true } }),
      parsed.data.clienteId ? tx.cliente.findFirst({ where: { id: parsed.data.clienteId, empresaId, ativo: true }, select: { id: true } }) : Promise.resolve(null),
    ]);
    if (!categoria || !conta || (parsed.data.clienteId && !cliente)) throw new Error("Categoria, conta ou cliente inválido.");
    const { id: lancamentoId, ...data } = parsed.data;
    await tx.lancamentoFinanceiro.updateMany({
      where: { id: lancamentoId, empresaId }, data: { ...data, clienteId: data.clienteId || null },
    });
    return true;
  });
  if (!updated) redirect(`/dashboard/financeiro/${type}?erro=possui_baixas`);
  refresh();
  redirect(`/dashboard/financeiro/${type}?salvo=1`);
}

export async function baixarLancamento(form: FormData) {
  const parsed = z.object({
    id, valor: money.refine((v) => new Prisma.Decimal(v).gt(0)),
    dataPagamento: dateValue, formaPagamento: optionalText,
    tipo: z.nativeEnum(TipoLancamento),
  }).safeParse(Object.fromEntries(form));
  const type = form.get("tipo") === "PAGAR" ? "contasapagar" : "contasareceber";
  if (!parsed.success) redirect(`/dashboard/financeiro/${type}?erro=dados_invalidos`);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  if (parsed.data.dataPagamento.toISOString().slice(0, 10) > today) {
    redirect(`/dashboard/financeiro/${type}?erro=data_futura`);
  }
  const { usuarioId, empresaId } = await dashboardContext();
  const result = await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
    await tx.$queryRaw`SELECT id FROM lancamentos_financeiros WHERE id = ${parsed.data.id}::uuid AND empresa_id = ${empresaId}::uuid FOR UPDATE`;
    const lancamento = await tx.lancamentoFinanceiro.findFirst({
      where: { id: parsed.data.id, empresaId, tipo: parsed.data.tipo },
      include: { pagamentos: true },
    });
    if (!lancamento) throw new Error("Lançamento não encontrado.");
    if (lancamento.status === "CANCELADO") return false;
    const remaining = saldoPendente(lancamento.valor, lancamento.pagamentos);
    if (!valorBaixaValido(new Prisma.Decimal(parsed.data.valor), remaining)) return false;
    await tx.pagamentoFinanceiro.create({ data: {
      empresaId, lancamentoId: lancamento.id, valor: parsed.data.valor,
      dataPagamento: parsed.data.dataPagamento, formaPagamento: parsed.data.formaPagamento,
    } });
    if (new Prisma.Decimal(parsed.data.valor).eq(remaining)) {
      await tx.lancamentoFinanceiro.updateMany({
        where: { id: lancamento.id, empresaId },
        data: { status: "PAGO", dataPagamento: parsed.data.dataPagamento, formaPagamento: parsed.data.formaPagamento },
      });
    }
    return true;
  });
  if (!result) redirect(`/dashboard/financeiro/${type}?erro=baixa_invalida`);
  refresh();
  redirect(`/dashboard/financeiro/${type}?salvo=1`);
}

export async function cancelarLancamento(form: FormData) {
  const parsed = z.object({ id, tipo: z.nativeEnum(TipoLancamento) }).parse(Object.fromEntries(form));
  const type = parsed.tipo === "PAGAR" ? "contasapagar" : "contasareceber";
  const { usuarioId, empresaId } = await dashboardContext();
  const cancelled = await withTenantRole(usuarioId, empresaId, roles, async (tx) => {
    await tx.$queryRaw`SELECT id FROM lancamentos_financeiros WHERE id = ${parsed.id}::uuid AND empresa_id = ${empresaId}::uuid FOR UPDATE`;
    const lancamento = await tx.lancamentoFinanceiro.findFirst({
      where: { id: parsed.id, empresaId, tipo: parsed.tipo },
      select: { status: true, _count: { select: { pagamentos: true } } },
    });
    if (!lancamento) throw new Error("Lançamento não encontrado.");
    if (lancamento.status === "PAGO" || lancamento._count.pagamentos) return false;
    await tx.lancamentoFinanceiro.updateMany({ where: { id: parsed.id, empresaId }, data: { status: "CANCELADO" } });
    return true;
  });
  if (!cancelled) redirect(`/dashboard/financeiro/${type}?erro=possui_baixas`);
  refresh();
  redirect(`/dashboard/financeiro/${type}?salvo=1`);
}
