import type { Prisma } from "@prisma/client";
import { compare, hash } from "bcryptjs";
import { z } from "zod";
import { camposEnderecoEmpresaSchema } from "./empresa-endereco.ts";

export const dadosEstabelecimentoSchema = z.object({
  nomeFantasia: z.string().trim().min(2).max(120),
  telefone: z.string().trim().max(30),
  whatsapp: z.string().trim().max(30),
  email: z.union([z.literal(""), z.string().trim().email().max(254).transform((value) => value.toLowerCase())]),
  ...camposEnderecoEmpresaSchema.shape,
});

export const senhaPropriaSchema = z.object({
  senhaAtual: z.string().min(1).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
  novaSenha: z.string().min(12).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
  confirmacao: z.string(),
}).refine((value) => value.novaSenha === value.confirmacao);

export async function salvarEstabelecimento(
  tx: Prisma.TransactionClient,
  empresaId: string,
  dados: z.infer<typeof dadosEstabelecimentoSchema>,
) {
  const empresa = await tx.empresa.findFirstOrThrow({ where: { id: empresaId }, select: { endereco: true } });
  if (empresa.endereco !== null && (typeof empresa.endereco !== "object" || Array.isArray(empresa.endereco))) {
    throw new Error("O endereço cadastrado da empresa não é um objeto válido.");
  }
  const { nomeFantasia, telefone, whatsapp, email, logradouro, numero, complemento, bairro, cidade, uf, cep } = dados;
  await tx.empresa.update({
    where: { id: empresaId },
    data: {
      nomeFantasia, telefone: telefone || null, whatsapp: whatsapp || null, email: email || null,
      endereco: { ...empresa.endereco, logradouro, numero, complemento, bairro, cidade, uf, cep },
    },
  });
}

export async function trocarSenhaPropria(
  tx: Prisma.TransactionClient,
  usuarioId: string,
  dados: z.infer<typeof senhaPropriaSchema>,
) {
  const usuario = await tx.user.findUnique({
    where: { id: usuarioId },
    select: { ativo: true, passwordHash: true },
  });
  if (!usuario?.ativo || !usuario.passwordHash || !(await compare(dados.senhaAtual, usuario.passwordHash))) {
    return "senha_atual_incorreta";
  }
  const senhaHash = await hash(dados.novaSenha, 12);
  const resultado = await tx.user.updateMany({
    where: { id: usuarioId, ativo: true, passwordHash: usuario.passwordHash },
    data: { passwordHash: senhaHash, senhaVersao: { increment: 1 } },
  });
  return resultado.count === 1 ? "salva" : "senha_alterada";
}
