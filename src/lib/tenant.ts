import {
  Perfil,
  Prisma,
  type Empresa,
} from "@prisma/client";
import { acessoEmpresaBloqueado } from "@/lib/acesso-empresa";
import { prisma } from "@/lib/prisma";

export class TenantAccessError extends Error {
  constructor(message = "Usuário sem acesso à empresa selecionada.") {
    super(message);
    this.name = "TenantAccessError";
  }
}

export class SubscriptionBlockedError extends Error {
  constructor() {
    super("A assinatura desta empresa está bloqueada ou cancelada.");
    this.name = "SubscriptionBlockedError";
  }
}

export class TenantPermissionError extends Error {
  constructor() {
    super("Perfil sem permissão para esta operação.");
    this.name = "TenantPermissionError";
  }
}

async function setUserContext(
  tx: Prisma.TransactionClient,
  usuarioId: string,
) {
  const usuario = await tx.user.findUnique({
    where: { id: usuarioId },
    select: { ativo: true },
  });
  if (!usuario?.ativo) throw new TenantAccessError("Conta inativa ou inexistente.");

  await tx.$queryRaw`SELECT set_config('app.current_user_id', ${usuarioId}, true)`;
}

export type EmpresaAssociada = Pick<
  Empresa,
  | "id"
  | "nomeFantasia"
  | "segmento"
  | "statusAssinatura"
  | "acessoBloqueado"
  | "dataProximoVencimento"
  | "motivoBloqueio"
  | "diasTolerancia"
>;

export async function getUserEmpresas(usuarioId: string) {
  return prisma.$transaction(async (tx) => {
    await setUserContext(tx, usuarioId);

    return tx.usuarioEmpresa.findMany({
      where: { usuarioId, ativo: true },
      select: {
        perfil: true,
        empresa: {
          select: {
            id: true,
            nomeFantasia: true,
            segmento: true,
            statusAssinatura: true,
            acessoBloqueado: true,
            dataProximoVencimento: true,
            motivoBloqueio: true,
            diasTolerancia: true,
          },
        },
      },
      orderBy: { empresa: { nomeFantasia: "asc" } },
    });
  });
}

export async function getEmpresaSelecionada(
  usuarioId: string,
  empresaId?: string,
): Promise<EmpresaAssociada | null> {
  const memberships = await getUserEmpresas(usuarioId);
  const selected = memberships.find(({ empresa }) => empresa.id === empresaId);
  return selected?.empresa ?? memberships[0]?.empresa ?? null;
}

export async function withTenant<T>(
  usuarioId: string,
  empresaId: string,
  callback: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await setUserContext(tx, usuarioId);

    const membership = await tx.usuarioEmpresa.findFirst({
      where: { usuarioId, empresaId, ativo: true },
      select: { empresa: { select: { statusAssinatura: true, acessoBloqueado: true } } },
    });

    if (!membership) throw new TenantAccessError();

    if (acessoEmpresaBloqueado(membership.empresa)) {
      throw new SubscriptionBlockedError();
    }

    await tx.$queryRaw`SELECT set_config('app.current_empresa_id', ${empresaId}, true)`;
    return callback(tx);
  });
}

export async function withTenantRole<T>(
  usuarioId: string,
  empresaId: string,
  perfisPermitidos: Perfil[],
  callback: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return withTenant(usuarioId, empresaId, async (tx) => {
    const membership = await tx.usuarioEmpresa.findFirst({
      where: { usuarioId, empresaId, ativo: true },
      select: { perfil: true },
    });
    if (!membership || !perfisPermitidos.includes(membership.perfil)) {
      throw new TenantPermissionError();
    }
    return callback(tx);
  });
}

export async function getPendingMensalidade(usuarioId: string, empresaId: string) {
  return prisma.$transaction(async (tx) => {
    await setUserContext(tx, usuarioId);
    const membership = await tx.usuarioEmpresa.findFirst({
      where: { usuarioId, empresaId, ativo: true },
      select: { id: true },
    });
    if (!membership) throw new TenantAccessError();

    await tx.$queryRaw`SELECT set_config('app.current_empresa_id', ${empresaId}, true)`;
    return tx.mensalidadeRevenda.findFirst({
      where: {
        empresaId,
        status: { in: ["PENDENTE", "ATRASADO"] },
      },
      orderBy: { dataVencimento: "asc" },
      select: {
        competencia: true,
        valor: true,
        dataVencimento: true,
        linkPagamento: true,
        status: true,
      },
    });
  });
}

export async function withSuperAdmin<T>(
  usuarioId: string,
  callback: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const usuario = await tx.user.findUnique({
      where: { id: usuarioId },
      select: { ativo: true, isSuperAdmin: true },
    });
    if (!usuario?.ativo || !usuario.isSuperAdmin) {
      throw new TenantPermissionError();
    }

    await tx.$queryRaw`SELECT set_config('app.is_super_admin', 'true', true)`;
    return callback(tx);
  });
}
