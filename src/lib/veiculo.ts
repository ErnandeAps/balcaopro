import { z } from "zod";

const texto = (max: number) => z.string().trim().max(max).transform((value) => value || null);
const numeroOpcional = (min: number, max: number) => z.string().trim()
  .refine((value) => !value || (/^\d+$/.test(value) && Number(value) >= min && Number(value) <= max))
  .transform((value) => value ? Number(value) : null);

export const veiculoSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]),
  clienteId: z.string().uuid(),
  placa: z.string().trim().max(12)
    .refine((value) => /^[a-zA-Z0-9 -]+$/.test(value))
    .transform((value) => value.replace(/[ -]/g, "").toUpperCase())
    .refine((value) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(value)),
  marca: texto(100),
  modelo: texto(120),
  versao: texto(120),
  anoFabricacao: numeroOpcional(1886, 2100),
  anoModelo: numeroOpcional(1886, 2100),
  cor: texto(60),
  chassi: texto(30),
  renavam: z.string().trim().max(11)
    .refine((value) => !value || /^\d{9,11}$/.test(value))
    .transform((value) => value || null),
  combustivel: texto(60),
  motorizacao: texto(80),
  cambio: texto(60),
  quilometragemHorimetro: numeroOpcional(0, 2147483647),
  acessoriosPadrao: texto(500),
  observacoes: texto(2000),
});
