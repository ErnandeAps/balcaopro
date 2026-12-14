type DadosEtiqueta = {
  empresa: { nomeFantasia: string; telefone: string | null; whatsapp: string | null };
  cliente: { nomeRazao: string; telefone: string | null; whatsapp: string | null };
  ordem: { numeroSequencial: number; dataEntrada: Date };
  objeto: { tipo: string; identificadorPrincipal: string } | null;
};

const dataEntrada = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

export function dadosEtiquetaOs({ empresa, cliente, ordem, objeto }: DadosEtiqueta) {
  const telefones = [empresa.telefone?.trim(), empresa.whatsapp?.trim()].filter((value): value is string => Boolean(value));
  return {
    empresa: empresa.nomeFantasia,
    numero: String(ordem.numeroSequencial),
    data: dataEntrada.format(ordem.dataEntrada),
    cliente: cliente.nomeRazao,
    telefoneCliente: cliente.telefone?.trim() || cliente.whatsapp?.trim() || "Não informado",
    serie: objeto?.tipo === "EQUIPAMENTO" ? objeto.identificadorPrincipal : "Não informada",
    telefoneEmpresa: [...new Set(telefones)].join(" - ") || "Não informado",
  };
}
