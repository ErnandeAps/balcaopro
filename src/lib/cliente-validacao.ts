import { TipoPessoa } from "@prisma/client";
import { z } from "zod";
import { money, optionalText } from "@/lib/formats";

export const clienteSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]),
  tipoPessoa: z.nativeEnum(TipoPessoa),
  nomeRazao: z.string().trim().min(2).max(160),
  documento: z.string().trim().max(20).transform((v) => v.replace(/\D/g, "") || null),
  inscricaoEstadual: z.string().trim().regex(/^(?:\d{10})?$/).transform((v) => v || null),
  telefone: optionalText,
  whatsapp: optionalText,
  email: z.string().trim().max(254).refine((v) => !v || z.string().email().safeParse(v).success).transform((v) => v || null),
  cep: optionalText,
  logradouro: optionalText,
  numero: optionalText,
  complemento: optionalText,
  bairro: optionalText,
  cidade: optionalText,
  uf: z.string().trim().max(2).transform((v) => v.toUpperCase() || null),
  limiteCredito: money,
  observacoes: optionalText,
  ativo: z.boolean(),
}).refine((v) => !v.documento || v.documento.length === (v.tipoPessoa === "PJ" ? 14 : 11), {
  message: "CPF ou CNPJ inválido",
}).refine((v) => v.tipoPessoa === "PJ" || !v.inscricaoEstadual, {
  message: "Inscrição estadual só pode ser informada para pessoa jurídica.",
  path: ["inscricaoEstadual"],
});
