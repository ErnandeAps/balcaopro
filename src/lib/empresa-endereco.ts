import { z } from "zod";

export const enderecoEmpresaSchema = z.object({
  logradouro: z.string().nullish(),
  numero: z.string().nullish(),
  complemento: z.string().nullish(),
  bairro: z.string().nullish(),
  cidade: z.string().nullish(),
  uf: z.string().nullish(),
  cep: z.string().nullish(),
});

export const camposEnderecoEmpresaSchema = z.object({
  logradouro: z.string().trim().max(500),
  numero: z.string().trim().max(500),
  complemento: z.string().trim().max(500),
  bairro: z.string().trim().max(500),
  cidade: z.string().trim().max(500),
  uf: z.string().trim().max(2).transform((value) => value.toUpperCase()),
  cep: z.string().trim().max(30),
});

export function linhasEnderecoEmpresa(value: unknown) {
  const parsed = enderecoEmpresaSchema.safeParse(value);
  const endereco = parsed.success ? parsed.data : null;
  const logradouro = [endereco?.logradouro, endereco?.numero, endereco?.complemento].filter(Boolean).join(", ");
  const rua = [logradouro, endereco?.bairro].filter(Boolean).join(" - ");
  const cidade = [endereco?.cidade, endereco?.uf].filter(Boolean).join(" / ");
  return {
    rua: rua || "Endereço não informado",
    cidadeCep: `${cidade || "Cidade / UF não informada"} - CEP: ${endereco?.cep || "Não informado"}`,
  };
}
