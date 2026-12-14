import type { Prisma } from "@prisma/client";
import { z } from "zod";

const campoDocumento = z.string().trim().max(100).transform((value) => value || null);
export const documentosOsSchema = z.object({
  patrimonio: campoDocumento,
  nfCliente: campoDocumento,
  nfRemessa: campoDocumento,
  nfRetorno: campoDocumento,
  nfServico: campoDocumento,
  numeroFatura: campoDocumento,
});

export async function salvarDocumentos(
  tx: Prisma.TransactionClient,
  empresaId: string,
  id: string,
  dados: z.output<typeof documentosOsSchema>,
) {
  const { count } = await tx.ordemServico.updateMany({
    where: { id, empresaId, status: { not: "CANCELADA" } },
    data: {
      patrimonio: dados.patrimonio, nfCliente: dados.nfCliente, nfRemessa: dados.nfRemessa,
      nfRetorno: dados.nfRetorno, nfServico: dados.nfServico, numeroFatura: dados.numeroFatura,
    },
  });
  if (count === 1) return "salvo";
  const ordem = await tx.ordemServico.findFirst({ where: { id, empresaId }, select: { status: true } });
  return ordem?.status === "CANCELADA" ? "finalizada" : "nao_encontrada";
}
