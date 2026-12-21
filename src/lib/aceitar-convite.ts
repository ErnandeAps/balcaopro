import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashTokenConvite } from "@/lib/convites-empresa";

type DadosContaNova = { nome: string; senhaHash: string };

export type EstadoConvite = {
  email: string;
  nome: string;
  empresaId: string;
  empresa: string;
  contaExiste: boolean;
  contaAtiva: boolean;
};

async function carregarConvite(
  tx: Prisma.TransactionClient,
  tokenHash: string,
) {
  await tx.$queryRaw`SELECT set_config('app.invite_token_hash', ${tokenHash}, true)`;
  const convite = await tx.conviteEmpresa.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      email: true,
      nome: true,
      perfil: true,
      empresaId: true,
      expiraEm: true,
      aceitoEm: true,
    },
  });
  if (!convite) return null;

  await tx.$queryRaw`SELECT set_config('app.current_empresa_id', ${convite.empresaId}, true)`;
  const empresa = await tx.empresa.findUniqueOrThrow({
    where: { id: convite.empresaId },
    select: {
      nomeFantasia: true,
      statusAssinatura: true,
      acessoBloqueado: true,
      plano: { select: { limiteUsuarios: true } },
    },
  });
  return { ...convite, empresa };
}

function conviteDisponivel(convite: { expiraEm: Date; aceitoEm: Date | null }) {
  return !convite.aceitoEm && convite.expiraEm.getTime() > Date.now();
}

export async function consultarConvite(token: string): Promise<EstadoConvite | null> {
  return prisma.$transaction(async (tx) => {
    const convite = await carregarConvite(tx, hashTokenConvite(token));
    if (!convite || !conviteDisponivel(convite)) return null;
    const usuario = await tx.user.findUnique({
      where: { email: convite.email },
      select: { id: true, ativo: true, isSuperAdmin: true },
    });
    return {
      email: convite.email,
      nome: convite.nome,
      empresaId: convite.empresaId,
      empresa: convite.empresa.nomeFantasia,
      contaExiste: Boolean(usuario),
      contaAtiva: Boolean(usuario?.ativo && !usuario.isSuperAdmin),
    };
  });
}

export async function aceitarConvite({
  token,
  usuarioId,
  contaNova,
}: {
  token: string;
  usuarioId?: string;
  contaNova?: DadosContaNova;
}) {
  return prisma.$transaction(async (tx) => {
    const tokenHash = hashTokenConvite(token);
    const convite = await carregarConvite(tx, tokenHash);
    if (!convite || !conviteDisponivel(convite)) return "convite_invalido" as const;

    await tx.$queryRaw`SELECT id FROM convites_empresas WHERE token_hash = ${tokenHash} FOR UPDATE`;

    if (
      convite.empresa.acessoBloqueado ||
      convite.empresa.statusAssinatura === "BLOQUEADA" ||
      convite.empresa.statusAssinatura === "CANCELADA"
    ) {
      return "empresa_indisponivel" as const;
    }

    const existente = await tx.user.findUnique({
      where: { email: convite.email },
      select: { id: true, ativo: true, isSuperAdmin: true },
    });
    let usuarioAceitoId: string;

    if (existente) {
      if (
        !usuarioId ||
        existente.id !== usuarioId ||
        !existente.ativo ||
        existente.isSuperAdmin
      ) {
        return "login_obrigatorio" as const;
      }
      usuarioAceitoId = existente.id;
      await tx.user.update({
        where: { id: existente.id },
        data: { emailVerified: new Date() },
      });
    } else {
      if (!contaNova) return "dados_invalidos" as const;
      const usuario = await tx.user.create({
        data: {
          name: contaNova.nome,
          email: convite.email,
          passwordHash: contaNova.senhaHash,
          emailVerified: new Date(),
        },
        select: { id: true },
      });
      usuarioAceitoId = usuario.id;
    }

    const [membros, outrosConvites, vinculo] = await Promise.all([
      tx.usuarioEmpresa.count({ where: { empresaId: convite.empresaId, ativo: true } }),
      tx.conviteEmpresa.count({
        where: {
          empresaId: convite.empresaId,
          email: { not: convite.email },
          aceitoEm: null,
          expiraEm: { gt: new Date() },
        },
      }),
      tx.usuarioEmpresa.findUnique({
        where: {
          usuarioId_empresaId: {
            usuarioId: usuarioAceitoId,
            empresaId: convite.empresaId,
          },
        },
        select: { ativo: true },
      }),
    ]);
    if (!vinculo?.ativo && membros + outrosConvites >= convite.empresa.plano.limiteUsuarios) {
      return "limite" as const;
    }

    await tx.usuarioEmpresa.upsert({
      where: {
        usuarioId_empresaId: {
          usuarioId: usuarioAceitoId,
          empresaId: convite.empresaId,
        },
      },
      update: { perfil: convite.perfil, ativo: true },
      create: {
        usuarioId: usuarioAceitoId,
        empresaId: convite.empresaId,
        perfil: convite.perfil,
      },
    });
    const consumido = await tx.conviteEmpresa.updateMany({
      where: { tokenHash, aceitoEm: null, expiraEm: { gt: new Date() } },
      data: { aceitoEm: new Date() },
    });
    if (consumido.count !== 1) throw new Error("Convite usado simultaneamente.");

    return { empresaId: convite.empresaId, contaExiste: Boolean(existente) } as const;
  });
}
