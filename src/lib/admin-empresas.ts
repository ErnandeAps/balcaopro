import type { Prisma } from "@prisma/client";

export async function excluirEmpresaSemDados(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM empresas WHERE id = ${id}::uuid FOR UPDATE`;
  if (rows.length === 0) return "nao_encontrada";

  const empresa = await tx.empresa.findUniqueOrThrow({
    where: { id },
    select: {
      _count: {
        select: {
          mensalidades: true,
          clientes: true,
          objetos: true,
          equipamentosCatalogo: true,
          servicos: true,
          pecas: true,
          orcamentos: true,
          ordensServico: true,
          vendas: true,
          movimentacoes: true,
          categoriasFinanceiras: true,
          contasFinanceiras: true,
          lancamentos: true,
          pagamentos: true,
        },
      },
    },
  });
  if (Object.values(empresa._count).some((count) => count > 0)) return "em_uso";

  const [orcamentoItem, osItem, vendaItem] = await Promise.all([
    tx.orcamentoItem.findFirst({ where: { empresaId: id }, select: { id: true } }),
    tx.osItem.findFirst({ where: { empresaId: id }, select: { id: true } }),
    tx.vendaBalcaoItem.findFirst({ where: { empresaId: id }, select: { id: true } }),
  ]);
  if (orcamentoItem || osItem || vendaItem) return "em_uso";

  await tx.empresa.delete({ where: { id } });
  return "excluida";
}
