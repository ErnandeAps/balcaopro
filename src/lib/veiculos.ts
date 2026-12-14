import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import type { veiculoSchema } from "./veiculo";

type DadosVeiculo = z.output<typeof veiculoSchema>;

async function segmentoPermitido(tx: Prisma.TransactionClient, empresaId: string) {
  return Boolean(await tx.empresa.findFirst({
    where: { id: empresaId, segmento: { in: ["AUTO_PECAS_OFICINA", "MISTO"] } },
    select: { id: true },
  }));
}

export async function salvarVeiculoNaEmpresa(tx: Prisma.TransactionClient, empresaId: string, dados: DadosVeiculo) {
  if (!await segmentoPermitido(tx, empresaId)) return "segmento";
  const { id, placa, ...campos } = dados;
  const cliente = await tx.cliente.findFirst({ where: { id: campos.clienteId, empresaId }, select: { id: true } });
  if (!cliente) return "cliente_invalido";
  const data = { ...campos, identificadorPrincipal: placa };
  if (id) {
    const updated = await tx.objetoAtendimento.updateMany({ where: { id, empresaId, tipo: "VEICULO" }, data });
    if (updated.count !== 1) return "nao_encontrado";
  } else {
    const empresa = await tx.empresa.update({
      where: { id: empresaId },
      data: { ultimoCodigoVeiculo: { increment: 1 } },
      select: { ultimoCodigoVeiculo: true },
    });
    await tx.objetoAtendimento.create({
      data: { ...data, empresaId, tipo: "VEICULO", codigoVeiculo: empresa.ultimoCodigoVeiculo },
    });
  }
  return "salvo";
}

export async function excluirVeiculoDaEmpresa(tx: Prisma.TransactionClient, empresaId: string, id: string) {
  if (!await segmentoPermitido(tx, empresaId)) return "segmento";
  await tx.$queryRaw`SELECT id FROM objetos_atendimento WHERE id = ${id}::uuid AND empresa_id = ${empresaId}::uuid AND tipo = 'VEICULO' FOR UPDATE`;
  const veiculo = await tx.objetoAtendimento.findFirst({
    where: { id, empresaId, tipo: "VEICULO" },
    select: { _count: { select: { orcamentos: true, ordensServico: true } } },
  });
  if (!veiculo) return "nao_encontrado";
  if (veiculo._count.orcamentos || veiculo._count.ordensServico) return "em_uso";
  const deleted = await tx.objetoAtendimento.deleteMany({ where: { id, empresaId, tipo: "VEICULO" } });
  return deleted.count === 1 ? "excluido" : "nao_encontrado";
}
