import { z } from "zod";
import { dateValue, money, optionalText, quantity } from "@/lib/formats";
import { documentosOsSchema } from "@/lib/documentos-os";

const uuidOpcional = z.union([z.literal(""), z.string().uuid()]).transform((value) => value || null);
const dataOpcional = z.union([z.literal(""), dateValue]).transform((value) => value || null);

export const ordemSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]),
  clienteId: z.string().uuid(),
  objetoId: uuidOpcional,
  tecnicoId: uuidOpcional,
  defeitoRelatado: z.string().trim().min(2).max(2000),
  laudoTecnico: z.string().trim().max(4000).transform((value) => value || null),
  dataPrevisao: dataOpcional,
  quilometragemEntrada: z.string().regex(/^\d{0,10}$/).refine((value) => !value || Number(value) <= 2147483647).transform((value) => value ? Number(value) : null),
  estado: optionalText, combustivel: optionalText, avarias: optionalText, acessorios: optionalText,
  equipamentoSerie: z.string().trim().max(100).default(""),
  equipamentoCatalogoId: z.union([z.literal(""), z.string().uuid()]).default(""),
  equipamentoMarca: z.string().trim().max(100).default(""),
  equipamentoModelo: z.string().trim().max(120).default(""),
  desconto: money,
  ...documentosOsSchema.partial().shape,
}).refine((value) => Boolean(value.equipamentoSerie) || (!value.equipamentoMarca && !value.equipamentoModelo && !value.equipamentoCatalogoId))
  .refine((value) => !value.equipamentoCatalogoId || (!value.equipamentoMarca && !value.equipamentoModelo));

export const itemOsSchema = z.object({
  osId: z.string().uuid(),
  tipo: z.enum(["SERVICO", "PECA"]),
  catalogoId: z.string().uuid(),
  quantidade: quantity.refine((value) => Number(value.replace(",", ".")) > 0),
  valorUnitario: money,
  tecnicoExecutorId: uuidOpcional,
});

export const statusOsSchema = z.object({
  osId: z.string().uuid(),
  destino: z.enum(["ABERTA", "EM_ANALISE", "AGUARDANDO_PECA", "AGUARDANDO_APROVACAO", "EM_EXECUCAO", "AGUARDANDO_FATURAMENTO", "CONCLUIDA", "AGUARDANDO_RETIRADA", "ENTREGUE", "CANCELADA"]),
  categoriaId: uuidOpcional,
  contaId: uuidOpcional,
  dataVencimento: dataOpcional,
});
