import type { Prisma } from "@prisma/client";
import { z } from "zod";

function destinoSeguro(value: string) {
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const cartaoGlobalSchema = z.object({
  titulo: z.string().trim().min(1).max(80),
  descricao: z.string().trim().min(1).max(200),
  textoLink: z.string().trim().min(1).max(60),
  destino: z.string().trim().min(1).max(500).refine(destinoSeguro),
});

type Editor = { email: string | null; ativo: boolean; isSuperAdmin: boolean } | null;

export function podeEditarCartao(usuario: Editor) {
  return usuario?.ativo === true && usuario.isSuperAdmin && usuario.email === "admin@bp.com";
}

export async function atualizarCartaoGlobal(
  tx: Prisma.TransactionClient,
  usuarioId: string,
  dados: z.infer<typeof cartaoGlobalSchema>,
) {
  const usuario = await tx.user.findUnique({
    where: { id: usuarioId },
    select: { email: true, ativo: true, isSuperAdmin: true },
  });
  if (!podeEditarCartao(usuario)) return false;

  await tx.$queryRaw`SELECT set_config('app.cartao_editor_id', ${usuarioId}, true)`;
  await tx.cartaoGlobal.update({ where: { id: 1 }, data: dados });
  return true;
}
