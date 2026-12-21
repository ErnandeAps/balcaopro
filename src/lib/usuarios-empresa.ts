import { Perfil, type Prisma } from "@prisma/client";

type DadosConvite = {
  nome: string;
  email: string;
  perfil: Perfil;
  tokenHash: string;
  expiraEm: Date;
};

async function verificarGestao(tx: Prisma.TransactionClient, empresaId: string, usuarioId: string) {
  await tx.$queryRaw`SELECT id FROM empresas WHERE id = ${empresaId}::uuid FOR UPDATE`;
  const gestor = await tx.usuarioEmpresa.findFirst({
    where: { empresaId, usuarioId, ativo: true, perfil: Perfil.ADMIN_EMPRESA, usuario: { ativo: true } },
    select: { id: true },
  });
  if (!gestor) throw new Error("Usuário sem permissão para gerenciar acessos.");
}

async function temVaga(
  tx: Prisma.TransactionClient,
  empresaId: string,
  emailSemReserva: string,
) {
  const empresa = await tx.empresa.findFirstOrThrow({
    where: { id: empresaId }, select: { plano: { select: { limiteUsuarios: true } } },
  });
  const [total, convites, atual] = await Promise.all([
    tx.usuarioEmpresa.count({ where: { empresaId, ativo: true } }),
    tx.conviteEmpresa.count({
      where: {
        empresaId,
        aceitoEm: null,
        expiraEm: { gt: new Date() },
        email: { not: emailSemReserva },
      },
    }),
    tx.conviteEmpresa.findUnique({
      where: { empresaId_email: { empresaId, email: emailSemReserva } },
      select: { aceitoEm: true, expiraEm: true },
    }),
  ]);
  const conviteAtivo = atual?.aceitoEm === null && atual.expiraEm.getTime() > Date.now();
  return {
    disponivel: conviteAtivo
      ? total + convites <= empresa.plano.limiteUsuarios
      : total + convites < empresa.plano.limiteUsuarios,
    atual,
  };
}

export async function convidarUsuarioEmpresa(
  tx: Prisma.TransactionClient,
  empresaId: string,
  gestorId: string,
  dados: DadosConvite,
) {
  await verificarGestao(tx, empresaId, gestorId);
  const usuario = await tx.user.findUnique({
    where: { email: dados.email },
    select: {
      id: true,
      isSuperAdmin: true,
      ativo: true,
      empresas: { where: { empresaId }, select: { ativo: true } },
    },
  });
  if (usuario?.empresas.some(({ ativo }) => ativo)) return { status: "ja_vinculado" as const };
  if (usuario && (!usuario.ativo || usuario.isSuperAdmin)) {
    return { status: "usuario_indisponivel" as const };
  }

  const reserva = await temVaga(tx, empresaId, dados.email);
  if (!reserva.disponivel && !reserva.atual) return { status: "limite" as const };

  const convite = await tx.conviteEmpresa.upsert({
    where: { empresaId_email: { empresaId, email: dados.email } },
    update: {
      tokenHash: dados.tokenHash,
      nome: dados.nome,
      perfil: dados.perfil,
      convidadoPorId: gestorId,
      expiraEm: dados.expiraEm,
      aceitoEm: null,
      criadoEm: new Date(),
    },
    create: {
      tokenHash: dados.tokenHash,
      nome: dados.nome,
      email: dados.email,
      perfil: dados.perfil,
      empresaId,
      convidadoPorId: gestorId,
      expiraEm: dados.expiraEm,
    },
    select: { id: true, email: true, nome: true, empresa: { select: { nomeFantasia: true } } },
  });
  return { status: "salvo" as const, convite };
}

export async function cancelarConviteEmpresa(
  tx: Prisma.TransactionClient,
  empresaId: string,
  gestorId: string,
  tokenHash: string,
) {
  await verificarGestao(tx, empresaId, gestorId);
  await tx.conviteEmpresa.deleteMany({ where: { empresaId, tokenHash, aceitoEm: null } });
}

export async function atualizarUsuarioEmpresa(
  tx: Prisma.TransactionClient,
  empresaId: string,
  gestorId: string,
  id: string,
  perfil: Perfil,
  ativo: boolean,
) {
  await verificarGestao(tx, empresaId, gestorId);
  const vinculo = await tx.usuarioEmpresa.findFirst({
    where: { id, empresaId }, select: { usuarioId: true, ativo: true, usuario: { select: { ativo: true, isSuperAdmin: true } } },
  });
  if (!vinculo || vinculo.usuario.isSuperAdmin) return "nao_encontrado";
  if (vinculo.usuarioId === gestorId && (!ativo || perfil !== Perfil.ADMIN_EMPRESA)) return "proprio_acesso";
  if (ativo && !vinculo.usuario.ativo) return "usuario_indisponivel";
  if (ativo && !vinculo.ativo) {
    const empresa = await tx.empresa.findFirstOrThrow({
      where: { id: empresaId }, select: { plano: { select: { limiteUsuarios: true } } },
    });
    const [membros, convites] = await Promise.all([
      tx.usuarioEmpresa.count({ where: { empresaId, ativo: true } }),
      tx.conviteEmpresa.count({
        where: { empresaId, aceitoEm: null, expiraEm: { gt: new Date() } },
      }),
    ]);
    if (membros + convites >= empresa.plano.limiteUsuarios) return "limite";
  }
  await tx.usuarioEmpresa.updateMany({ where: { id, empresaId }, data: { perfil, ativo } });
  return "salvo";
}
