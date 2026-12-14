export function acessoEmpresaBloqueado(empresa: {
  acessoBloqueado: boolean;
  statusAssinatura: string;
}) {
  return empresa.acessoBloqueado ||
    empresa.statusAssinatura === "BLOQUEADA" ||
    empresa.statusAssinatura === "CANCELADA";
}
