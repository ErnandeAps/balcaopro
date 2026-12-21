import { createHash, randomBytes } from "node:crypto";
import { Perfil } from "@prisma/client";
import { enviarEmailConvite } from "@/lib/email-convite";
import { withTenantRole } from "@/lib/tenant";
import { cancelarConviteEmpresa, convidarUsuarioEmpresa } from "@/lib/usuarios-empresa";

const VALIDADE_CONVITE_MS = 72 * 60 * 60 * 1000;

export function hashTokenConvite(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function despacharConviteEmpresa({
  empresaId,
  gestorId,
  nome,
  email,
  perfil,
}: {
  empresaId: string;
  gestorId: string;
  nome: string;
  email: string;
  perfil: Perfil;
}) {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashTokenConvite(token);
  const resultado = await withTenantRole(gestorId, empresaId, [Perfil.ADMIN_EMPRESA], (tx) =>
    convidarUsuarioEmpresa(tx, empresaId, gestorId, {
      nome,
      email,
      perfil,
      tokenHash,
      expiraEm: new Date(Date.now() + VALIDADE_CONVITE_MS),
    }));

  if (resultado.status !== "salvo") return resultado;

  try {
    await enviarEmailConvite({ token, ...resultado.convite, empresa: resultado.convite.empresa.nomeFantasia });
  } catch (error) {
    try {
      await withTenantRole(gestorId, empresaId, [Perfil.ADMIN_EMPRESA], (tx) =>
        cancelarConviteEmpresa(tx, empresaId, gestorId, tokenHash));
    } catch (cleanupError) {
      console.error("Falha ao remover convite após erro de envio.", cleanupError);
    }
    throw error;
  }

  return { status: "salvo" as const };
}
