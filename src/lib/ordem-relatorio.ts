import type { Prisma } from "@prisma/client";

export async function buscarHistoricoEquipamento(tx: Prisma.TransactionClient, empresaId: string, serie: string) {
  return tx.ordemServico.findMany({
    where: {
      empresaId,
      objeto: {
        is: {
          tipo: "EQUIPAMENTO",
          identificadorPrincipal: { equals: serie, mode: "insensitive" },
        },
      },
    },
    orderBy: { dataEntrada: "desc" },
    take: 100,
    select: {
      id: true,
      numeroSequencial: true,
      dataEntrada: true,
      status: true,
      defeitoRelatado: true,
      laudoTecnico: true,
      cliente: { select: { nomeRazao: true } },
    },
  });
}

export async function buscarRelatorioOs(tx: Prisma.TransactionClient, empresaId: string, id: string) {
  const ordem = await tx.ordemServico.findFirst({
    where: { id, empresaId },
    include: { itens: { where: { empresaId }, orderBy: { id: "asc" } } },
  });
  if (!ordem) return null;

  const [empresa, cliente, objeto, tecnico] = await Promise.all([
    tx.empresa.findFirst({
      where: { id: empresaId },
      select: { nomeFantasia: true, razaoSocial: true, cnpj: true, inscricaoEstadual: true, telefone: true, whatsapp: true, email: true, endereco: true },
    }),
    tx.cliente.findFirst({
      where: { id: ordem.clienteId, empresaId },
      select: { nomeRazao: true, documento: true, telefone: true, whatsapp: true, email: true },
    }),
    ordem.objetoId ? tx.objetoAtendimento.findFirst({
      where: { id: ordem.objetoId, empresaId },
      select: { tipo: true, descricao: true, marca: true, modelo: true, versao: true, cor: true, anoFabricacao: true, anoModelo: true, identificadorPrincipal: true },
    }) : null,
    ordem.tecnicoId ? tx.usuarioEmpresa.findFirst({
      where: { empresaId, usuarioId: ordem.tecnicoId },
      select: { usuario: { select: { name: true, email: true } } },
    }) : null,
  ]);
  if (!empresa || !cliente || (ordem.objetoId && !objeto)) {
    throw new Error("Os dados vinculados à ordem de serviço não foram encontrados nesta empresa.");
  }
  return { ordem, empresa, cliente, objeto, tecnico };
}
