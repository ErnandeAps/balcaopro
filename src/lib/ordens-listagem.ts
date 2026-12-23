import type { Prisma, StatusOS } from "@prisma/client";

export const statusLabels = {
  ABERTA: "Aberta",
  EM_ANALISE: "Em análise",
  AGUARDANDO_PECA: "Aguardando peça",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  EM_EXECUCAO: "Em execução",
  AGUARDANDO_FATURAMENTO: "Aguardando faturamento",
  CONCLUIDA: "Concluída",
  AGUARDANDO_RETIRADA: "Aguardando retirada",
  ENTREGUE: "Entregue",
  CANCELADA: "Cancelada",
} satisfies Record<StatusOS, string>;

export function filtroOrdensListagem(
  empresaId: string,
  busca?: string,
  status?: string,
): Prisma.OrdemServicoWhereInput {
  const q = busca?.trim();
  const selectedStatus = status && Object.hasOwn(statusLabels, status)
    ? status as StatusOS
    : undefined;
  const numero = q?.replace(/^#/, "");
  const numeroBusca = numero && /^[1-9]\d*$/.test(numero) && Number(numero) <= 2147483647
    ? Number(numero)
    : null;

  return {
    empresaId,
    ...(selectedStatus ? { status: selectedStatus } : {}),
    ...(q
      ? {
          OR: [
            ...(numeroBusca !== null ? [{ numeroSequencial: numeroBusca }] : []),
            { defeitoRelatado: { contains: q, mode: "insensitive" as const } },
            { cliente: { nomeRazao: { contains: q, mode: "insensitive" as const } } },
            { objeto: { is: { tipo: "EQUIPAMENTO" as const, identificadorPrincipal: { contains: q, mode: "insensitive" as const } } } },
          ],
        }
      : {}),
  };
}
